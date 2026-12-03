export function parseTimestamp(value: string): number | null {
  const match = /^(\d{1,6}):([0-5]\d)$/.exec(value.trim());
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

export function formatTimestamp(seconds: number): string {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export type ProgressValue = { editionId: string | null; episode: number; positionSeconds: number; episodeCompleted: boolean };

export function needsConfirmation(saved: ProgressValue, next: ProgressValue): boolean {
  if (next.episode !== saved.episode) return next.episode > saved.episode;
  if (next.episode === 0) return false;
  if (saved.episodeCompleted) return false;
  return next.episodeCompleted || next.editionId !== saved.editionId || next.positionSeconds > saved.positionSeconds;
}
