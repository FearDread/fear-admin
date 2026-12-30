// modules/screenShare.js
export default function screenModule(sb) {

    
    let screenStream = null;
    let screenSenders = [];
    let peerConnection = null;
    let isSharing = false;
    let opts = {};

    // Cached DOM elements
    let $toggleBtn = null;
    let $screenVideo = null;
    let $screenContainer = null;
    let $statusBadge = null;

    /**
     * Attach all tracks (video + optional system audio) to RTCPeerConnection
     * Returns a boolean indicating if renegotiation is required
     */
    const attachScreenTracks = (stream) => {
        if (!peerConnection || typeof peerConnection.addTrack !== 'function') {
            return false;
        }

        screenSenders = stream.getTracks().map((track) => {
            return peerConnection.addTrack(track, stream);
        });

        return screenSenders.length > 0;
    };

    /**
     * Remove the screen share senders from RTCPeerConnection
     * Returns a boolean indicating if renegotiation is required
     */
    const detachScreenTracks = () => {
        if (!peerConnection || typeof peerConnection.removeTrack !== 'function') {
            screenSenders = [];
            return false;
        }

        const hadSenders = screenSenders.length > 0;

        screenSenders.forEach((sender) => {
            try {
                peerConnection.removeTrack(sender);
            } catch (err) {
                sb.warn('Could not remove screen sender:', err);
            }
        });

        screenSenders = [];
        return hadSenders;
    };

    /**
     * Update UI controls, dedicated screen preview container, and badges
     */
    const updateUI = (sharing) => {
        if ($toggleBtn && $toggleBtn.length) {
            $toggleBtn
                .toggleClass(opts.activeClass, sharing)
                .text(sharing ? opts.stopLabel : opts.startLabel);
        }

        if ($screenContainer && $screenContainer.length) {
            $screenContainer.toggle(sharing);
        }

        if ($statusBadge && $statusBadge.length) {
            $statusBadge.text(sharing ? 'Sharing Screen' : '').toggle(sharing);
        }
    };

    /**
     * Start capturing the screen and add it as an independent stream
     */
    const startSharing = () => {
        if (isSharing) {
            return Promise.resolve(screenStream);
        }

        if (!navigator.mediaDevices || !navigator.mediaDevices.getDisplayMedia) {
            const err = new Error('Screen sharing is not supported in this browser.');
            sb.warn(err.message);
            return sb
                .emit('screenshare:error', { error: err })
                .then(() => Promise.reject(err));
        }

        return navigator.mediaDevices
            .getDisplayMedia(opts.constraints)
            .then((stream) => {
                screenStream = stream;
                isSharing = true;

                const videoTrack = stream.getVideoTracks()[0];

                // Handle user clicking the browser's built-in "Stop sharing" bar
                if (videoTrack) {
                    videoTrack.onended = () => {
                        stopSharing();
                    };
                }

                // Render screen into its own dedicated <video> element (separate from camera)
                if ($screenVideo && $screenVideo.length) {
                    $screenVideo[0].srcObject = screenStream;
                }

                const needsRenegotiation = attachScreenTracks(screenStream);

                updateUI(true);
                sb.log('Simultaneous screen sharing started');

                return sb
                    .emit('screenshare:started', {
                        stream: screenStream,
                        streamId: screenStream.id,
                        senders: screenSenders,
                        needsRenegotiation
                    })
                    .then(() => {
                        if (needsRenegotiation) {
                            return sb.emit('webrtc:renegotiate', {
                                reason: 'screenshare:started',
                                streamId: screenStream.id
                            });
                        }
                    });
            })
            .then(() => screenStream)
            .catch((error) => {
                isSharing = false;
                if (error.name !== 'AbortError' && error.name !== 'NotAllowedError') {
                    sb.warn('Screen share failed:', error);
                    sb.emit('screenshare:error', { error });
                }
                return Promise.reject(error);
            });
    };

    /**
     * Stop screen capture and remove its tracks from the peer connection
     */
    const stopSharing = () => {
        if (!isSharing && !screenStream) {
            return Promise.resolve();
        }

        const stoppedStreamId = screenStream ? screenStream.id : null;

        if (screenStream) {
            screenStream.getTracks().forEach((track) => {
                track.onended = null;
                track.stop();
            });
            screenStream = null;
        }

        isSharing = false;

        const needsRenegotiation = detachScreenTracks();

        if ($screenVideo && $screenVideo.length) {
            $screenVideo[0].srcObject = null;
        }

        updateUI(false);
        sb.log('Simultaneous screen sharing stopped');

        return sb
            .emit('screenshare:stopped', {
                streamId: stoppedStreamId,
                needsRenegotiation
            })
            .then(() => {
                if (needsRenegotiation) {
                    return sb.emit('webrtc:renegotiate', {
                        reason: 'screenshare:stopped',
                        streamId: stoppedStreamId
                    });
                }
            });
    };

    /**
     * Toggle screen sharing state
     */
    const toggleSharing = () => {
        return isSharing ? stopSharing() : startSharing();
    };

    return {
        load: (options = {}) => {
            opts = sb.utils.merge(
                {},
                {
                    toggleButton: '#btn-screen-share',
                    screenVideo: '#local-screen-video',
                    screenContainer: '#local-screen-container',
                    statusBadge: '#screen-share-status',
                    activeClass: 'is-sharing',
                    startLabel: 'Share Screen',
                    stopLabel: 'Stop Sharing',
                    constraints: {
                        video: { cursor: 'always' },
                        audio: false
                    }
                },
                options
            );

            peerConnection = opts.peerConnection || null;

            return sb.ready().then(() => {
                $toggleBtn = sb.$(opts.toggleButton);
                $screenVideo = sb.$(opts.screenVideo);
                $screenContainer = sb.$(opts.screenContainer);
                $statusBadge = sb.$(opts.statusBadge);

                if ($toggleBtn.length) {
                    $toggleBtn.on('click.screenShare', (e) => {
                        e.preventDefault();
                        toggleSharing().catch(() => { });
                    });
                }

                // Control commands via FEAR broker
                sb.add('screenshare:start', () => startSharing());
                sb.add('screenshare:stop', () => stopSharing());
                sb.add('screenshare:toggle', () => toggleSharing());

                // Receive active RTCPeerConnection from your WebRTC module
                sb.add('webrtc:connection:ready', (data) => {
                    if (data && data.peerConnection) {
                        peerConnection = data.peerConnection;
                    }
                });

                // Clean up when call ends
                sb.add('webrtc:connection:closed', () => {
                    stopSharing();
                    peerConnection = null;
                    screenSenders = [];
                });

                updateUI(false);
                sb.log('ScreenShare (simultaneous track) module loaded');
            });
        },

        unload: () => {
            return stopSharing().then(() => {
                if ($toggleBtn && $toggleBtn.length) {
                    $toggleBtn.off('.screenShare');
                }
                peerConnection = null;
                screenSenders = [];
                sb.log('ScreenShare module unloaded');
            });
        },

        // Direct registry API
        start: startSharing,
        stop: stopSharing,
        toggle: toggleSharing,
        isActive: () => isSharing,
        getStream: () => screenStream
    };
};
