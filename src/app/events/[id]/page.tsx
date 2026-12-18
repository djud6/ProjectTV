import { EventDetail } from "@/features/events/EventDetail";
export const metadata = { title: "Event | SceneTalk", robots: { index: false, follow: false } };
export default async function EventPage({ params }: { params: Promise<{ id: string }> }) {
 return <EventDetail id={(await params).id}/>;
}
