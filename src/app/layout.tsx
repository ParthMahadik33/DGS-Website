import type { Metadata, Viewport } from "next";
import { Manrope, Newsreader } from "next/font/google";
import "./globals.css";

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-manrope",
  display: "swap",
});

const newsreader = Newsreader({
  subsets: ["latin"],
  weight: ["400", "500"],
  style: ["normal"],
  variable: "--font-newsreader",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("http://localhost:3005"),
  title: "DGS Sheetal Sky · Lokhandwala, Andheri West",
  description:
    "Interactive architectural concept for DGS Sheetal Sky exploring demo floor selections, illustrative 2 BHK layout, and living room.",
  openGraph: {
    title: "DGS Sheetal Sky · Lokhandwala, Andheri West",
    description:
      "Interactive architectural concept for DGS Sheetal Sky exploring demo floor selections, illustrative 2 BHK layout, and living room.",
    images: ["/images/sheetal-sky-hero.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#181818",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${manrope.variable} ${newsreader.variable}`}>
      <head>
        <link
          rel="preload"
          as="image"
          href="/images/sheetal-sky-hero.png"
          media="(min-width: 1024px)"
          fetchPriority="high"
        />
        <link
          rel="preload"
          as="image"
          href="/images/sheetal-sky-mobile.png"
          media="(max-width: 1023px)"
          fetchPriority="high"
        />
        <link
          rel="preload"
          as="image"
          href="/images/apartment-cutaway.png"
        />
        <link
          rel="preload"
          as="image"
          href="/images/living-room.png"
        />
      </head>
      <body className="bg-[#181818] text-[#F5F5F4] antialiased selection:bg-[#C89F72] selection:text-[#181818]">
        <a
          href="#main-stage"
          className="button-sm sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-50 focus:rounded-lg focus:bg-[#181818] focus:px-3 focus:py-2 focus:text-[#F5F5F4] focus:outline-2 focus:outline-offset-2 focus:outline-[#C89F72]"
        >
          Skip to experience
        </a>
        {children}
      </body>
    </html>
  );
}
