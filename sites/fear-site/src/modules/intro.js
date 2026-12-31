// Full-screen intro (once per session) and the looping hero video
export default function (gui, $) {

    gui.create('intro', (sb) => ({

        load() {

            const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

            const play = (v) => {
                if (!v) return;
                v.muted = true;
                Promise.resolve(v.play()).catch(() => {});
            };

            sb.add('route:change', () => { if (!still) play($('#view .bgv')[0]); });

            let seen = false;

            try { seen = sessionStorage.getItem('fear-intro') === '1'; } catch (e) { }

            if (still || seen || !['', '#home'].includes(location.hash)) return;

            const $intro = $('<div id="intro"><video muted playsinline src="/media/intro.mp4"></video><button type="button">Skip intro</button></div>').appendTo('body');
            const video = $intro.find('video')[0];

            const done = () => {
                try { sessionStorage.setItem('fear-intro', '1'); } catch (e) {}

                $intro.fadeOut(600, () => $intro.remove());
            };

            $intro.find('button').on('click', done);

            $(video).on('ended error', done);

            video.muted = true;

            Promise.resolve(video.play()).catch(done);

            setTimeout(done, 9000); // never trap a visitor on a stalled video
        },

        unload() {
            sb.fire('route:unload', () => {
                console.log('unload intro called');
            });
        }
    }));
}
