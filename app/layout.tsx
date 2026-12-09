import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Nunito_Sans, Rubik } from "next/font/google";
import "./globals.css";

const rubik = Rubik({ variable: "--font-rubik", subsets: ["cyrillic", "latin"], weight: ["600"] });
const nunito = Nunito_Sans({ variable: "--font-nunito", subsets: ["cyrillic", "latin"], weight: ["400", "600"] });

export const metadata: Metadata = {
  title: "ApaGo",
  description: "Занятие для вас и присмотр за ребёнком в том же здании",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#fbf7f2",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ru" className={`${rubik.variable} ${nunito.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
        {children}
      </body>
    </html>
  );
}
