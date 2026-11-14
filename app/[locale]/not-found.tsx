import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import NotFoundContent from "./NotFoundContent";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations("common");
  return { title: t("notFound.metaTitle") };
}

/** Any URL without a page: the public layout's title and sentence, with the way home and to the job board. */
export default function NotFound() {
  return <NotFoundContent />;
}
