import * as rootParams from "next/root-params";
import { notFound } from "next/navigation";
import { hasLocale } from "next-intl";
import { getRequestConfig } from "next-intl/server";
import { routing } from "./routing";
import { loadMessages } from "./messages";

export default getRequestConfig(async ({ locale: requested }) => {
  // An explicit locale (a page passing its params' locale), else the locale segment of the URL. Either can
  // be any first path segment ("features" for an old /features/opengraph-image URL), so both are checked.
  const locale = requested ?? (await rootParams.locale());
  if (!hasLocale(routing.locales, locale)) notFound();

  return {
    locale,
    messages: await loadMessages(locale),
    // No date goes through next-intl's formatter: the app formats dates with Intl and their own zones.
    // A zone here only stops next-intl warning on the server that none is configured.
    timeZone: "UTC",
  };
});
