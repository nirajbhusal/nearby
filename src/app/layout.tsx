import type { Metadata, Viewport } from "next";
import { Bagel_Fat_One, Figtree } from "next/font/google";
import Script from "next/script";
import { AppShell } from "@/components/AppShell";
import { SITE_DESCRIPTION, SITE_NAME, SITE_TITLE, SITE_URL, brandAsset, shareAsset } from "@/lib/site";
import { flightFetchBoot } from "@/lib/flight-fetch";
import { introBoot } from "@/lib/intro";
import { mapScopeBoot } from "@/lib/map-scope";
import { sidebarBoot } from "@/lib/sidebar";
import { newYearBoot } from "@/lib/new-year";
import { themeBoot } from "@/lib/tod";
import "./globals.css";

const body = Figtree({
  variable: "--font-figtree",
  subsets: ["latin"],
  display: "swap",
});

const display = Bagel_Fat_One({
  variable: "--font-bagel",
  weight: "400",
  subsets: ["latin"],
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  colorScheme: "light",
  themeColor: "#f5efe6",
};

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: SITE_TITLE,
    template: `%s`,
  },
  description: SITE_DESCRIPTION,
  applicationName: SITE_NAME,
  manifest: "/nearby/manifest-light.webmanifest",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: SITE_NAME,
  },
  icons: {
    icon: [
      { url: brandAsset("favicon.svg"), type: "image/svg+xml" },
      { url: brandAsset("favicon.ico"), sizes: "48x48" },
      { url: brandAsset("favicon-32.png"), sizes: "32x32", type: "image/png" },
    ],
    apple: [{ url: brandAsset("apple-touch-icon.png"), sizes: "180x180" }],
    other: [{ rel: "mask-icon", url: brandAsset("safari-pinned-tab.svg"), color: "#e07a00" }],
  },
  openGraph: {
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    url: `${SITE_URL}/`,
    siteName: SITE_NAME,
    type: "website",
    images: [{ url: shareAsset("share.png"), width: 1200, height: 630, alt: SITE_TITLE, type: "image/png" }],
  },
  twitter: {
    card: "summary_large_image",
    title: SITE_TITLE,
    description: SITE_DESCRIPTION,
    images: [shareAsset("share.png")],
  },
  other: {
    "apple-mobile-web-app-capable": "yes",
    "mobile-web-app-capable": "yes",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${body.variable} ${display.variable} h-full antialiased`} data-theme="light" suppressHydrationWarning>
      <head>
        <script id="theme-boot" dangerouslySetInnerHTML={{ __html: themeBoot }} />
        <script id="sidebar-boot" dangerouslySetInnerHTML={{ __html: sidebarBoot }} />
        <script id="map-scope-boot" dangerouslySetInnerHTML={{ __html: mapScopeBoot }} />
        <script id="intro-boot" dangerouslySetInnerHTML={{ __html: introBoot }} />
        <script id="nye-boot" dangerouslySetInnerHTML={{ __html: newYearBoot }} />
        <link rel="manifest" href="/nearby/manifest-light.webmanifest" />
        <link rel="apple-touch-startup-image" href={brandAsset("splash/light-1170x2532.png")} media="(device-width: 390px) and (device-height: 844px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href={brandAsset("splash/light-1179x2556.png")} media="(device-width: 393px) and (device-height: 852px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href={brandAsset("splash/light-1290x2796.png")} media="(device-width: 430px) and (device-height: 932px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
        <link rel="apple-touch-startup-image" href={brandAsset("splash/light-1125x2436.png")} media="(device-width: 375px) and (device-height: 812px) and (-webkit-device-pixel-ratio: 3) and (orientation: portrait)" />
      </head>
      <body className="flex min-h-full flex-col">
        <Script id="flight-fetch" strategy="beforeInteractive">
          {flightFetchBoot}
        </Script>
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
