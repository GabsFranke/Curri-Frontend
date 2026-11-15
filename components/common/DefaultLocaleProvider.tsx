"use client";

import type { ReactNode } from "react";
import { NextIntlClientProvider, type AbstractIntlMessages } from "next-intl";
import { routing } from "@/i18n/routing";

/**
 * The default locale's context for a page with no locale in its URL (the global 404): no request
 * config is read, so it cannot itself fail. The page passes the messages its components read.
 */
export default function DefaultLocaleProvider({ children, messages }: { children: ReactNode; messages: Record<string, unknown> }) {
  return (
    // The time zone of i18n/request.ts, which this page does not read.
    <NextIntlClientProvider locale={routing.defaultLocale} messages={messages as AbstractIntlMessages} timeZone="UTC">
      {children}
    </NextIntlClientProvider>
  );
}
