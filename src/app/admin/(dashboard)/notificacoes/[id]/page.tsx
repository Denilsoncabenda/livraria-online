import { AnnouncementDetails } from "@/components/admin/AnnouncementDetails";

export default function AdminAnnouncementDetailsPage({ params }: { params: { id: string } }) {
  return <AnnouncementDetails id={params.id} />;
}
