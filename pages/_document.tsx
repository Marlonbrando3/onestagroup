import { Html, Head, Main, NextScript } from "next/document";
import Script from "next/script";
import { CRM_THEME_BOOT_SCRIPT, isThemedPath } from "@/components/crm/crmThemeBoot";

export default function Document(props: any) {
  const path = props.__NEXT_DATA__?.page || "";
  return (
    <Html lang={path === "/en" || path.startsWith("/en/") ? "en" : "pl"}>
      <Head>
        <link rel="icon" type="image/png" href="/logotype_Onesta.png" />
        {isThemedPath(path) ? <script dangerouslySetInnerHTML={{ __html: CRM_THEME_BOOT_SCRIPT }} /> : null}
      </Head>
      <body className="antialiased">
        <Script id="google-tag-manager" strategy="beforeInteractive">
          {`
            (function(w,d,s,l,i){
              w[l]=w[l]||[];
              w[l].push({'gtm.start': new Date().getTime(),event:'gtm.js'});
              var f=d.getElementsByTagName(s)[0],
              j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';
              j.async=true;
              j.src='https://www.googletagmanager.com/gtm.js?id='+i+dl;
              f.parentNode.insertBefore(j,f);
            })(window,document,'script','dataLayer','GTM-NKPS7M7Z');
          `}
        </Script>
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-NKPS7M7Z"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <Main />
        <NextScript />
      </body>
    </Html>
  );
}
