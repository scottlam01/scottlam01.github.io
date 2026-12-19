import type { Metadata } from "next";
import { Schibsted_Grotesk } from "next/font/google";
import { profile } from "@/content/site";
import "./globals.css";

const schibstedGrotesk = Schibsted_Grotesk({
  variable: "--font-schibsted",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL("https://scottlam01.github.io"),
  title: `${profile.name}, full-stack developer`,
  description: profile.intro,
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${schibstedGrotesk.variable} antialiased`}>
      <body>{children}</body>
    </html>
  );
}
