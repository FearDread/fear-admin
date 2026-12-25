'use client';

import Script from 'next/script';

export default function MyChatBotWidget() {
    return (
        <>
            <div id="my-chat-widget-container" />

            <Script
                src="https://storage.googleapis.com/mychatbot-widget-assets/v1/assistant/assistant.js"
                strategy="afterInteractive"
                data-key="wa_pk_OSvAENtResLWmsUS3kyj0x"
                onLoad={() => {
                    if (window.MyChatBot) {
                        const metadata = {};
                        const config = {
                            "data-key":"wa_pk_OSvAENtResLWmsUS3kyj0x"
                        };
                        window.MyChatBot.mount('#my-chat-widget-container', config);
                    }
                }}
            />
        </>
    );
}
