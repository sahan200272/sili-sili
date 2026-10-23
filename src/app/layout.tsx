import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SHOP } from "@/config/shop";

export const metadata: Metadata = {
  title: { default: SHOP.name, template: `%s | ${SHOP.shortName}` },
  description: SHOP.tagline,
  applicationName: SHOP.shortName,
  appleWebApp: { capable: true, title: SHOP.shortName, statusBarStyle: "default" },
  icons: { icon: [{ url: "/icon.svg", type: "image/svg+xml" }, { url: "/icon-192.png", sizes: "192x192" }], apple: "/apple-icon.png" },
};

export const viewport: Viewport = {
  themeColor: "#0b7a6e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full">{children}</body>
    </html>
  );
}
