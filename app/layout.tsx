import { Geist, Geist_Mono } from "next/font/google";
import type { Metadata } from "next";
import "./globals.css";
import { enableMapSet } from "immer";
import RootLayoutClient from "./RootLayoutClient";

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
  metadataBase: new URL('https://curri-ai.com'),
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
        url: '/og-image.png',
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
    images: ['/twitter-image.png'],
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
    // google: 'your-google-verification-code',
    // yandex: 'your-yandex-verification-code',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>
        <RootLayoutClient>{children}</RootLayoutClient>
      </body>
    </html>
  );
}
