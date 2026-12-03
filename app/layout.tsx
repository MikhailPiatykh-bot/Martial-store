import type { Metadata } from "next";
import { Manrope, Unbounded } from "next/font/google";
import { Suspense } from "react";
import { CartProvider } from "@/components/CartProvider";
import { SiteChrome } from "@/components/SiteChrome";
import { rasprodazhaCards } from "@/lib/rasprodazha";
import { YandexMetrika } from "@/components/YandexMetrika";
import { YandexMetrikaClicks, YandexMetrikaHit } from "@/components/YandexMetrikaTracker";
import "./globals.css";

const sans = Manrope({ subsets: ["latin", "cyrillic"], variable: "--font-sans", display: "swap" });
const display = Unbounded({ subsets: ["latin", "cyrillic"], variable: "--font-display", display: "swap", preload: false });

export const metadata: Metadata = {
  metadataBase: new URL("https://martial-store.ru"),
  title: { absolute: "Инвентарь для ушу | Martial Store" },
  description:
    "Оружие, форма, обувь и аксессуары для ушу. Доставка по России в пункт СДЭК, самовывоз в Москве.",
  openGraph: {
    type: "website",
    siteName: "Martial Store",
    locale: "ru_RU",
    url: "/",
    images: [{ url: "/brand/og-default.jpg", width: 1200, height: 630, alt: "Martial Store — товары для ушу" }],
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const showSale = rasprodazhaCards().length > 0;
  return (
    <html lang="ru" className={`${sans.variable} ${display.variable}`}>
      <body>
        <CartProvider>
          <SiteChrome showSale={showSale}>{children}</SiteChrome>
        </CartProvider>
        <YandexMetrika />
        <YandexMetrikaClicks />
        <Suspense fallback={null}>
          <YandexMetrikaHit />
        </Suspense>
      </body>
    </html>
  );
}
