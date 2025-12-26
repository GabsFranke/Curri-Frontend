import { redirect } from "next/navigation";

export default function DashboardBasePage() {
  redirect("/dashboard/profile");
}
