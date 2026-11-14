import type { Metadata } from "next";
import { notFound } from "next/navigation";
import "../globals.css";
import { enableMapSet } from "immer";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { AppRouterCacheProvider } from "@mui/material-nextjs/v16-appRouter";
import RootLayoutClient from "./RootLayoutClient";
import GoogleAnalytics from "../../components/common/GoogleAnalytics";
import { routing } from "../../i18n/routing";
import { fontClassNames } from "../../styles/fonts";
import { themeInitScript } from "../../styles/themeInitScript";
import { rootMetadata } from "./rootMetadata";

enableMapSet();

export { generateStaticParams } from "../../i18n/staticParams";

// generateMetadata takes the layout's own props type: Next's type check asks for the slot in both.
type Props = Readonly<{
  children: React.ReactNode;
  /** `@structured` slot: JSON-LD scripts, null on routes without a slot page. */
  structured: React.ReactNode;
  params: Promise<{ locale: string }>;
}>;

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params;
  return rootMetadata(locale);
}

export default async function RootLayout({ children, structured, params }: Props) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) {
    notFound();
  }

  return (
    // The theme script may hide <html> before hydration.
    <html lang={locale} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body className={fontClassNames}>
        <GoogleAnalytics />
        {/* Puts the MUI (Emotion) styles in the server HTML. */}
        <AppRouterCacheProvider>
          <NextIntlClientProvider>
            <RootLayoutClient>{children}</RootLayoutClient>
          </NextIntlClientProvider>
        </AppRouterCacheProvider>
        {structured}
      </body>
    </html>
  );
}
