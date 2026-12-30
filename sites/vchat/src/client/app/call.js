// app/call.js
import { E2EE } from '../../e2ee/e2ee.js';

/**
 * Full-mesh WebRTC. The joiner offers to everyone already present; existing peers answer.
 * Hooks: onLocal, onJoined, onPeer, onPeerGone, onPeerState, onPeerScreen, onPeerScreenGone, onChat, onSafety, onError, onDisconnected.
 */
export class Call {
    constructor({ signal, iceServers, room, username, hooks = {} }) {
        this.signal = signal;
        this.iceServers = iceServers;
        this.room = room;
        this.username = username;
        this.hooks = hooks;
        this.peers = new Map();
        this.local = null;
        this.screenStream = null;
        this.myId = null;
        this.closed = false;
        this.e2ee = new E2EE();
    }

    emit(name, ...args) {
        if (this.hooks[name]) this.hooks[name](...args);
    }

    async start() {
        if (!this.e2ee.supported) {
            throw new Error(
                'This browser cannot join encrypted calls. Use a current Chrome, Edge, Firefox or Safari (VP8 and encoded transforms are required).'
            );
        }

        try {
            this.local = await navigator.mediaDevices.getUserMedia({
                audio: true,
                video: { width: { ideal: 1280 }, height: { ideal: 720 } },
            });
        } catch (err) {
            this.local = await navigator.mediaDevices.getUserMedia({ audio: true });
        }

        this.e2ee.init();
        this.emit('onLocal', this.local);
        this.wire();
        this.signal.send({ type: 'join', room: this.room, username: this.username });
    }

    wire() {
        const s = this.signal;

        s.on('joined', (m) => {
            this.myId = m.peerId;
            this.emit('onJoined', m);
            return Promise.all(m.peers.map((p) => this.connect(p)));
        });
        s.on('peer-joined', (m) => {
            this.ensure(m.peerId, m.username);
        });
        s.on('peer-left', (m) => this.drop(m.peerId));
        s.on('video-offer', (m) => this.onOffer(m));
        s.on('video-answer', (m) => this.onAnswer(m));
        s.on('new-ice-candidate', (m) => this.onCandidate(m));
        s.on('e2e-key', (m) => this.onKey(m));
        s.on('message', (m) => this.emit('onChat', m, m.from === this.myId));
        s.on('error', (m) => this.emit('onError', m));
        s.on('close', () => {
            if (!this.closed) this.emit('onDisconnected');
        });
    }

    ensure(id, username) {
        const existing = this.peers.get(id);
        if (existing) return existing;

        const pc = new RTCPeerConnection({ iceServers: this.iceServers });
        const peer = {
            id,
            username: username || 'guest',
            pc,
            stream: new MediaStream(),
            screenStream: null,
            screenSenders: [],
            queued: [],
            remoteSet: false,
        };
        this.peers.set(id, peer);

        // Primary camera + mic transceivers
        ['audio', 'video'].forEach((kind) => {
            const track = this.local.getTracks().find((t) => t.kind === kind);
            let transceiver;

            if (track) {
                const sender = pc.addTrack(track, this.local);
                transceiver = pc.getTransceivers().find((t) => t.sender === sender);
            } else {
                transceiver = pc.addTransceiver(kind, { direction: 'recvonly' });
            }

            if (!this.e2ee.supported) return;

            if (track) transceiver.sender.transform = this.e2ee.senderTransform(id);
            transceiver.receiver.transform = this.e2ee.receiverTransform(id);
            if (kind === 'video') this.preferVp8(transceiver);
        });

        // If we are already sharing our screen when a new peer joins, attach it immediately
        if (this.screenStream) {
            this._attachScreenToPeer(peer, this.screenStream);
        }

        pc.ontrack = (event) => {
            // Attach E2EE receiver transform immediately for dynamically added screen tracks
            if (this.e2ee.supported && !event.receiver.transform) {
                event.receiver.transform = this.e2ee.receiverTransform(id);
            }

            const incomingStream = event.streams && event.streams[0];
            const isPrimaryTrack =
                event.track.kind === 'audio' ||
                (event.track.kind === 'video' && peer.stream.getVideoTracks().length === 0);

            if (isPrimaryTrack) {
                peer.stream.addTrack(event.track);
                return;
            }

            // Secondary video track = remote peer's screen share
            if (!peer.screenStream) {
                peer.screenStream = incomingStream || new MediaStream();
            }
            if (!peer.screenStream.getTracks().includes(event.track)) {
                peer.screenStream.addTrack(event.track);
            }

            this.emit('onPeerScreen', peer, peer.screenStream);

            const cleanupRemoteScreen = () => {
                if (peer.screenStream) {
                    peer.screenStream = null;
                    this.emit('onPeerScreenGone', peer.id);
                }
            };

            event.track.onended = cleanupRemoteScreen;
            event.track.onmute = cleanupRemoteScreen;
        };

        pc.onicecandidate = (event) => {
            if (event.candidate) {
                this.signal.send({ type: 'new-ice-candidate', to: id, candidate: event.candidate });
            }
        };
        pc.onconnectionstatechange = () => this.emit('onPeerState', peer, pc.connectionState);

        if (this.e2ee.supported) {
            peer.keyReady = this.e2ee.begin(id).then((publicKey) => {
                this.signal.send({ type: 'e2e-key', to: id, publicKey });
            });
        }

        this.emit('onPeer', peer);
        return peer;
    }

    _attachScreenToPeer(peer, stream) {
        if (peer.screenSenders.length) return;

        stream.getTracks().forEach((track) => {
            const sender = peer.pc.addTrack(track, stream);
            const transceiver = peer.pc.getTransceivers().find((t) => t.sender === sender);

            if (this.e2ee.supported && transceiver) {
                transceiver.sender.transform = this.e2ee.senderTransform(peer.id);
                if (track.kind === 'video') this.preferVp8(transceiver);
            }
            peer.screenSenders.push(sender);
        });
    }

    async addScreenStream(stream) {
        this.screenStream = stream;
        const tasks = [];

        this.peers.forEach((peer) => {
            this._attachScreenToPeer(peer, stream);
            tasks.push(this.renegotiate(peer));
        });

        await Promise.all(tasks);
    }

    async removeScreenStream() {
        this.screenStream = null;
        const tasks = [];

        this.peers.forEach((peer) => {
            if (!peer.screenSenders.length) return;
            peer.screenSenders.forEach((sender) => {
                try {
                    peer.pc.removeTrack(sender);
                } catch (err) {
                    /* ignore already closed */
                }
            });
            peer.screenSenders = [];
            tasks.push(this.renegotiate(peer));
        });

        await Promise.all(tasks);
    }

    async renegotiate(peer) {
        if (peer.pc.signalingState !== 'stable') return;
        const offer = await peer.pc.createOffer();
        await peer.pc.setLocalDescription(offer);
        this.signal.send({ type: 'video-offer', to: peer.id, sdp: peer.pc.localDescription });
    }

    preferVp8(transceiver) {
        try {
            const caps = RTCRtpSender.getCapabilities('video');
            if (!transceiver || !caps || !transceiver.setCodecPreferences) return;

            const codecs = caps.codecs.filter((c) => /^video\/(vp8|rtx)$/i.test(c.mimeType));
            if (codecs.some((c) => /vp8/i.test(c.mimeType))) transceiver.setCodecPreferences(codecs);
        } catch (err) {
            console.warn('could not pin VP8:', err);
        }
    }

    async connect({ peerId, username }) {
        const peer = this.ensure(peerId, username);
        const offer = await peer.pc.createOffer();
        await peer.pc.setLocalDescription(offer);
        this.signal.send({ type: 'video-offer', to: peerId, sdp: peer.pc.localDescription });
    }

    async onOffer(m) {
        const peer = this.ensure(m.from, m.username);
        await peer.pc.setRemoteDescription(m.sdp);
        peer.remoteSet = true;
        await this.flush(peer);

        const answer = await peer.pc.createAnswer();
        await peer.pc.setLocalDescription(answer);
        this.signal.send({ type: 'video-answer', to: m.from, sdp: peer.pc.localDescription });
    }

    async onAnswer(m) {
        const peer = this.peers.get(m.from);
        if (!peer) return;
        await peer.pc.setRemoteDescription(m.sdp);
        peer.remoteSet = true;
        await this.flush(peer);
    }

    async onCandidate(m) {
        const peer = this.peers.get(m.from);
        if (!peer) return;
        if (!peer.remoteSet) return peer.queued.push(m.candidate);
        await peer.pc.addIceCandidate(m.candidate).catch(() => { });
    }

    async flush(peer) {
        const pending = peer.queued.splice(0);
        await Promise.all(pending.map((c) => peer.pc.addIceCandidate(c).catch(() => { })));
    }

    async onKey(m) {
        if (!this.e2ee.supported) return;
        const peer = this.ensure(m.from, m.username);
        await peer.keyReady;
        const code = await this.e2ee.accept(m.from, m.publicKey);
        this.emit('onSafety', peer, code);
    }

    drop(id) {
        const peer = this.peers.get(id);
        if (!peer) return;
        peer.pc.close();
        this.e2ee.drop(id);
        this.peers.delete(id);
        this.emit('onPeerGone', id);
    }

    setAudio(on) {
        this.local.getAudioTracks().forEach((t) => (t.enabled = on));
    }

    setVideo(on) {
        this.local.getVideoTracks().forEach((t) => (t.enabled = on));
    }

    sendChat(text) {
        this.signal.send({ type: 'message', text });
    }

    close() {
        if (this.closed) return;
        this.closed = true;
        this.signal.send({ type: 'leave' });
        [...this.peers.keys()].forEach((id) => this.drop(id));
        if (this.local) this.local.getTracks().forEach((t) => t.stop());
        if (this.screenStream) this.screenStream.getTracks().forEach((t) => t.stop());
        setTimeout(() => {
            this.signal.close();
            this.e2ee.dispose();
        }, 150);
    }
}
