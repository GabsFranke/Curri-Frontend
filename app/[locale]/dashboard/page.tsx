import { getLocale } from "next-intl/server";
import { redirect } from "@/i18n/navigation";

export default async function DashboardBasePage() {
  redirect({ href: "/dashboard/profile", locale: await getLocale() });
}
