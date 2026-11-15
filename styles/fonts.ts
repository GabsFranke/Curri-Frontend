import { Bricolage_Grotesque, Geist, Geist_Mono } from "next/font/google";

// The MUI theme reads these variables (styles/tokens.ts): Geist for body text,
// Geist Mono for numbers and costs, Bricolage Grotesque for h1 to h3.
const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  axes: ["opsz"],
});

/** The body's class names, which set the font variables. */
export const fontClassNames = `${geistSans.variable} ${geistMono.variable} ${bricolage.variable}`;
