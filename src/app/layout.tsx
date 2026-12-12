import type { Metadata } from "next";
import { Playfair_Display, Courier_Prime, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";

const playfair = Playfair_Display({
  subsets: ["latin"],
  weight: ["600", "700", "800", "900"],
  variable: "--font-display",
});

const courier = Courier_Prime({
  subsets: ["latin"],
  weight: ["400", "700"],
  variable: "--font-mono-retro",
});

const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans-retro",
});

export const metadata: Metadata = {
  title: "STOCK TICKER // 1937 Live Exchange",
  description:
    "A retro 1937 Stock Ticker web game with live automated market bells.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${playfair.variable} ${courier.variable} ${jakarta.variable}`}
    >
      <body className="min-h-screen bg-[#efe6d2] text-[#1c1917] selection:bg-[#1973b8]/25">
        {children}
      </body>
    </html>
  );
}
