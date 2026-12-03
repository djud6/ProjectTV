import { describe, expect, it } from "vitest";
import { pollInput, voteInput } from "./schema";
import { screenPollText } from "./screen";
const id = "e9000000-0000-0000-0000-000000000001";
const input = { episodeId: id, eventId: null, title: "Did you enjoy this episode?", options: [{ label: "Yes", episode: 1 }, { label: "No", episode: 1 }] };
describe("poll inputs and provisional screening", () => {
 it("requires exactly one scope and 2 to 6 bounded options", () => {
  expect(pollInput.safeParse(input).success).toBe(true);
  expect(pollInput.safeParse({ ...input, eventId: id }).success).toBe(false);
  expect(pollInput.safeParse({ ...input, episodeId: null }).success).toBe(false);
  expect(pollInput.safeParse({ ...input, options: [input.options[0]] }).success).toBe(false);
  expect(pollInput.safeParse({ ...input, options: Array(7).fill(input.options[0]) }).success).toBe(false);
  expect(pollInput.safeParse({ ...input, options: [{ label: "Yes", episode: -1 }, input.options[1]] }).success).toBe(false);
  expect(pollInput.safeParse({ ...input, title: " " }).success).toBe(false);
 });
 it("accepts only UUID vote targets, with no trusted voter progress", () => {
  expect(voteInput.parse({ pollId: id, optionId: id, voterEpisode: 0 })).toEqual({ pollId: id, optionId: id });
  expect(voteInput.safeParse({ pollId: id, optionId: "bad" }).success).toBe(false);
 });
 it("quarantines free text and additions to safe generic text", () => {
  expect(screenPollText("Did you enjoy this episode?")).toBe("published");
  expect(screenPollText("Yes")).toBe("published");
  for (const text of ["Ruby wins", "Yes, Ruby leaves", "Who is your favourite? Ruby wins", "", "YES"]) {
   expect(screenPollText(text)).toBe("quarantined");
  }
 });
});
