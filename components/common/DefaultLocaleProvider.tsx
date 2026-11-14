"use client";

import type { ReactNode } from "react";
import { NextIntlClientProvider } from "next-intl";
import { routing } from "@/i18n/routing";

/**
 * The default locale's context for a page with no locale in its URL (the global 404): no request
 * config is read, so it needs no messages and cannot itself fail.
 */
export default function DefaultLocaleProvider({ children }: { children: ReactNode }) {
  return <NextIntlClientProvider locale={routing.defaultLocale}>{children}</NextIntlClientProvider>;
}
