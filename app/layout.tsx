import type { Metadata, Viewport } from 'next';
import { Plus_Jakarta_Sans, DM_Sans } from 'next/font/google';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['200', '300', '400', '500', '600', '700'],
  variable: '--font-display',
  display: 'swap',
});

const dmSans = DM_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-sans',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'iOS Weather — Ultra-Realistic Animated Weather Visuals',
  description:
    'Ultra-realistic animated iOS-style weather backgrounds covering 29 live conditions from Clear, Sun Showers, Rain, and Thunderstorms to Frigid, Hail, Snow, Blizzard, Freezing Rain, Hurricane, and Tropical Storm.',
  openGraph: {
    title: 'iOS Weather — Ultra-Realistic Animated Weather Visuals',
    description:
      'Ultra-realistic animated iOS-style weather backgrounds covering 29 live conditions from Clear, Sun Showers, Rain, and Thunderstorms to Frigid, Hail, Snow, Blizzard, Freezing Rain, Hurricane, and Tropical Storm.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'iOS Weather — Ultra-Realistic Animated Weather Visuals',
    description:
      'Ultra-realistic animated iOS-style weather backgrounds covering 29 live conditions from Clear, Sun Showers, Rain, and Thunderstorms to Frigid, Hail, Snow, Blizzard, Freezing Rain, Hurricane, and Tropical Storm.',
  },
};

export const viewport: Viewport = {
  themeColor: '#171e2b',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html
      lang="en"
      className={`${plusJakarta.variable} ${dmSans.variable}`}
    >
      <body
        suppressHydrationWarning
        className="font-sans antialiased bg-[#171e2b] text-white selection:bg-sky-400/30 selection:text-white overflow-x-hidden"
      >
        {children}
      </body>
    </html>
  );
}
