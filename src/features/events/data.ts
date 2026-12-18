import "server-only";
// Explicit columns keep invite tokens out of list/detail queries; generated DB types await Docker.
export const eventColumns = "id,host_id,episode_id,title,description,starts_at,host_time_zone,visibility,capacity,spoiler_mode,event_status,show_id,status";
export type EventRecord = {
 id: string; host_id: string | null; episode_id: string; title: string; description: string;
 starts_at: string; host_time_zone: string; visibility: string; capacity: number | null;
 spoiler_mode: string; event_status: string; show_id: string; status: string;
};
