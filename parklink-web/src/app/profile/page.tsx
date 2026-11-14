import { redirect } from "next/navigation";

/** Kept for old links; the account page lives in the dashboard. */
export default function ProfileRedirectPage() {
  redirect("/dashboard/profile");
}
