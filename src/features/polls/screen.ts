// TODO: switch to A's screenComment(text, boundaryEpisode, episodes) once a/comments merges.
// Exact generic text is the only content we can confidently screen without catalog context.
export function screenPollText(text: string): "published" | "quarantined" {
 return ["Who is your favourite?", "What do you think?", "Did you enjoy this episode?",
  "Yes", "No", "Maybe", "Loved it", "Liked it", "Unsure"].includes(text.trim()) ? "published" : "quarantined";
}
