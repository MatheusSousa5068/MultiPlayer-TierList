import type { Metadata } from "next";
import { Plus_Jakarta_Sans } from "next/font/google";
import Image from "next/image";
import Link from "next/link";
import { Toaster } from "@/components/ui/sonner";
import "./globals.css";

const display = Plus_Jakarta_Sans({
  variable: "--font-display",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
});

export const metadata: Metadata = {
  title: { default: "Tierlist Multiplayer", template: "%s · Tierlist" },
  description: "Create a tier list, share a link, vote together.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${display.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        <nav className="sticky top-0 z-50 flex h-16 items-center border-b border-border/60 bg-background/80 px-6 backdrop-blur-sm">
          <Link href="/">
            <Image
              src="/logo.png"
              alt="Rankier"
              width={120}
              height={40}
              className="h-10 w-auto object-contain"
              priority
            />
          </Link>
        </nav>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
