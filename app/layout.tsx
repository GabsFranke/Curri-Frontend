import { Geist, Geist_Mono } from "next/font/google";
import type { Metadata } from "next";
import "./globals.css";
import { enableMapSet } from "immer";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import RootLayoutClient from "./RootLayoutClient";
import GoogleAnalytics from "../components/common/GoogleAnalytics";
import { themeInitScript } from "../styles/themeInitScript";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

enableMapSet();

export const metadata: Metadata = {
  metadataBase: new URL('https://curri-ai.com'), // Primary domain (no www)
  title: {
    default: 'Curri - AI-Powered CV Builder | Create Professional Resumes',
    template: '%s | Curri'
  },
  description: 'Create personalized, professional CVs with AI assistance. Curri helps job seekers build optimized resumes tailored to specific roles using intelligent agents.',
  keywords: ['CV builder', 'resume builder', 'AI resume', 'AI CV', 'job application', 'career tools', 'professional CV', 'resume templates', 'ATS-friendly resume', 'CV generator'],
  authors: [{ name: 'Curri' }],
  creator: 'Curri',
  publisher: 'Curri',
  formatDetection: {
    email: false,
    address: false,
    telephone: false,
  },
  openGraph: {
    type: 'website',
    locale: 'en_US',
    url: 'https://curri-ai.com',
    siteName: 'Curri',
    title: 'Curri - AI-Powered CV Builder',
    description: 'Create personalized, professional CVs with AI assistance. Get noticed by employers with optimized resumes.',
    images: [
      {
        url: 'https://curri-ai.com/og-image.png',
        width: 1200,
        height: 630,
        alt: 'Curri - AI-Powered CV Builder',
      }
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Curri - AI-Powered CV Builder',
    description: 'Create personalized, professional CVs with AI assistance. Get noticed by employers.',
    images: ['https://curri-ai.com/og-image.png'],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
  verification: {
    // Add your verification codes when ready
    // To get Google Search Console verification code:
    // 1. Go to https://search.google.com/search-console
    // 2. Add property for curri-ai.com
    // 3. Choose "HTML tag" verification method
    // 4. Copy the content value and paste below
    // google: 'your-google-verification-code',
  },
};

// Google Search Console verification
// Uncomment and add your verification code when ready
// export const metadata = {
//   ...metadata,
//   verification: {
//     google: 'your-verification-code-here',
//   },
// };

export default function RootLayout({
  children,
  structured,
}: Readonly<{
  children: React.ReactNode;
  /** `@structured` slot: JSON-LD scripts, null on routes without a slot page. */
  structured: React.ReactNode;
}>) {
  return (
    // The theme script may hide <html> before hydration.
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <GoogleAnalytics />
        {/* Puts the MUI (Emotion) styles in the server HTML. */}
        <AppRouterCacheProvider>
          <RootLayoutClient>{children}</RootLayoutClient>
        </AppRouterCacheProvider>
        {structured}
      </body>
    </html>
  );
}
