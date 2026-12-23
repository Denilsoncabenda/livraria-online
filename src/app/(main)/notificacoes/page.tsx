import { NotificationCenter } from "@/components/notifications/NotificationCenter";
import { getCachedSession } from "@/lib/auth";
import { redirect } from "next/navigation";

export default async function NotificationsPage() {
  const session = await getCachedSession();
  if (!session?.user) redirect("/login");
  return <NotificationCenter />;
}
