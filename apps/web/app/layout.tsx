import type { Metadata, Viewport } from "next";
import { SiteShell } from "../components/site-shell";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "Discord Tube — Video kültürünün yeni adresi",
    template: "%s · Discord Tube"
  },
  description: "Bağımsız içerik üreticileri, topluluklar ve keşfedilmeyi bekleyen videolar için yeni bir platform.",
  applicationName: "Discord Tube",
  openGraph: {
    title: "Discord Tube",
    description: "İzle. Keşfet. Topluluğunu bul.",
    type: "website"
  }
};

export const viewport: Viewport = {
  themeColor: "#080a10",
  colorScheme: "dark"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="tr">
      <body><SiteShell>{children}</SiteShell></body>
    </html>
  );
}
