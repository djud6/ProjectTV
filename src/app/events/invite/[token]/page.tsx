import { EventDetail } from "@/features/events/EventDetail";
export const metadata = { title: "Event invite | SceneTalk", robots: { index: false, follow: false }, referrer: "no-referrer" };
export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
 return <EventDetail token={(await params).token}/>;
}
