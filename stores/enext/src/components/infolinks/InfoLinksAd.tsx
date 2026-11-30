'use client';

import Script from 'next/script';

const InfolinksAd = ({ pid = 3450067, wsid = 0 }) => {
  return (
    <>
      {/* 1. Define global variables before the external script runs */}
      <Script id="infolinks-config" strategy="afterInteractive">
        {`
          var infolinks_pid = ${pid};
          var infolinks_wsid = ${wsid};
        `}
      </Script>

      {/* 2. Load the main Infolinks script */}
      <Script
        id="infolinks-main"
        src="https://infolinks.com"
        strategy="afterInteractive"
      />
    </>
  );
};

export default InfolinksAd;
