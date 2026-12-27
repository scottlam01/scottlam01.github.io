import type { ReactNode } from 'react';
import type { Metadata } from 'next';
import { Bebas_Neue, Jersey_10, Space_Grotesk } from 'next/font/google';
import { profile } from '../content/site';
import { INTRO_VISIT_SCRIPT } from '../components/intro/intro-visit';
import { SmoothScroll } from '../components/layout/smooth-scroll';
import './globals.css';

// Headings and text
const spaceGrotesk = Space_Grotesk({
  variable: '--font-space-grotesk',
  subsets: ['latin'],
});

// The entrance: "Click to Start" and the countdown
const bebasNeue = Bebas_Neue({
  variable: '--font-bebas-neue',
  subsets: ['latin'],
  weight: '400',
});

// Scott's name on the home screen
const jersey = Jersey_10({
  variable: '--font-jersey',
  subsets: ['latin'],
  weight: '400',
});

/** The title and description for browser tabs and search results. */
export const metadata: Metadata = {
  metadataBase: new URL('https://scottlam01.github.io'),
  title: `${profile.name}, full-stack developer`,
  description: profile.intro,
  // The picture for shared links is opengraph-image.jpg, beside this file
  openGraph: {
    type: 'website',
    url: '/',
    title: `${profile.name}, full-stack developer`,
    description: profile.intro,
  },
  twitter: { card: 'summary_large_image' },
};

/** Wraps the page with its fonts, and the script for returning visitors. */
export default function RootLayout({ children }: LayoutProps<'/'>): ReactNode {
  return (
    // The script below adds an attribute before React starts, so React must not report it
    <html
      lang="en"
      className={`${spaceGrotesk.variable} ${bebasNeue.variable} ${jersey.variable} antialiased`}
      suppressHydrationWarning
    >
      <head>
        {/* Runs before the first paint, so returning visitors never see the entrance flash */}
        <script dangerouslySetInnerHTML={{ __html: INTRO_VISIT_SCRIPT }} />
      </head>
      <body>
        <SmoothScroll />
        {children}
      </body>
    </html>
  );
}
