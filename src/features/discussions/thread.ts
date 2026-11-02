export type CommentRow = {
  id: string;
  parent_id: string | null;
  author_id: string | null;
  body: string | null;
  scene_seconds: number | null;
  spoiler_episode: number;
  status: string;
  edited_at: string | null;
  deleted_at: string | null;
  created_at: string;
  author: { username: string } | null;
};

export type ThreadNode = CommentRow & { replies: ThreadNode[] };
export type ThreadSort = "scene" | "newest";

/**
 * Builds reply trees from rows the RLS-scoped client returned. A reply whose parent the viewer
 * can't see is dropped rather than promoted, so its position doesn't hint at a hidden comment.
 */
export function buildThreads(rows: CommentRow[], sort: ThreadSort): ThreadNode[] {
  const nodes = new Map(rows.map((r) => [r.id, { ...r, replies: [] as ThreadNode[] }]));
  const roots: ThreadNode[] = [];
  for (const n of nodes.values()) {
    if (n.parent_id === null) roots.push(n);
    else nodes.get(n.parent_id)?.replies.push(n);
  }
  const byTime = (a: ThreadNode, b: ThreadNode) => a.created_at.localeCompare(b.created_at);
  for (const n of nodes.values()) n.replies.sort(byTime);

  if (sort === "newest") return roots.sort((a, b) => b.created_at.localeCompare(a.created_at));
  // Time-in-episode first; comments without a timestamp go after anchored ones.
  return roots.sort(
    (a, b) =>
      (a.scene_seconds ?? Number.MAX_SAFE_INTEGER) - (b.scene_seconds ?? Number.MAX_SAFE_INTEGER) ||
      byTime(a, b),
  );
}
