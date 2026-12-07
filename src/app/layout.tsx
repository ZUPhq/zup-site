import type { Metadata, Viewport } from "next";
import { Inter, Poppins } from "next/font/google";
import Script from "next/script";
import CookieBanner from "@/components/CookieBanner";
import { CONSENT_STORAGE_KEY, GA_MEASUREMENT_ID } from "@/config/analytics";
import "./globals.css";

// Google Consent Mode v2. Runs before gtag.js: everything starts denied, and a
// visitor who already accepted (CookieBanner) is granted analytics right away.
// Ad keys stay denied, the site runs no ads.
const GTAG_CONSENT = `
window.dataLayer = window.dataLayer || [];
window.gtag = function gtag(){ window.dataLayer.push(arguments); };
window.gtag('consent', 'default', {
  analytics_storage: 'denied',
  ad_storage: 'denied',
  ad_user_data: 'denied',
  ad_personalization: 'denied',
  wait_for_update: 500
});
try {
  if (window.localStorage.getItem(${JSON.stringify(CONSENT_STORAGE_KEY)}) === 'granted') {
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
  }
} catch (e) {}
`;

const GTAG_CONFIG = `
window.gtag('js', new Date());
window.gtag('config', ${JSON.stringify(GA_MEASUREMENT_ID)});
`;

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const poppins = Poppins({
  subsets: ["latin"],
  // Only weight 500 is rendered (ScrollChip label, contact button). Add
  // weights back here if new Poppins text uses them.
  weight: ["500"],
  variable: "--font-poppins",
  display: "swap",
});

export const metadata: Metadata = {
  title: "ZUP | Your Creative Agency",
  description:
    "Not your marketing agency. Your creative agency. Branding, identity, campaigns, built to be remembered.",
};

export const viewport: Viewport = {
  themeColor: "#0a0a0a",
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${inter.variable} ${poppins.variable}`}>
      <body className="font-sans">
        <Script id="gtag-consent" strategy="beforeInteractive">
          {GTAG_CONSENT}
        </Script>
        <Script
          src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
          strategy="afterInteractive"
        />
        <Script id="gtag-config" strategy="afterInteractive">
          {GTAG_CONFIG}
        </Script>
        {children}
        <CookieBanner />
      </body>
    </html>
  );
}
