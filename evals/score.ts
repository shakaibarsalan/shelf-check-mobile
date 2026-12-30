import type { Db } from "../src/data/db";
import { keysOf } from "../src/matching/compare";
import { matchesFor } from "../src/matching/lookup";
import listings from "./listings.json";

/**
 * Listings the way a person would type them, each with the notice it belongs to, or null when no notice does.
 * They come from shelf-check, where the same comparison runs on MongoDB. Here it goes through SQLite,
 * once in Node (npm run eval) and once on the phone itself (the measure screen).
 */
export interface Score {
  recalled: number;
  found: number;
  sure: number;
  harmless: number;
  look: number;
  wrong: number;
  /** Milliseconds per listing, sorted. */
  times: number[];
}

export async function score(notices: Db, set: "dev" | "test", withModel: boolean): Promise<Score> {
  const result: Score = { recalled: 0, found: 0, sure: 0, harmless: 0, look: 0, wrong: 0, times: [] };
  for (const { notice, brand, title, model } of listings.filter((l) => l.set === set)) {
    const start = performance.now();
    const matches = await matchesFor(notices, keysOf({ title, brand, model: withModel ? model : "" }));
    result.times.push(performance.now() - start);
    if (notice === null) {
      result.harmless++;
      if (matches.some((m) => m.level !== "name")) result.wrong++;
      else if (matches.length) result.look++;
    } else {
      const match = matches.find((m) => m.recallId === notice);
      result.recalled++;
      if (match) result.found++;
      if (match && match.level !== "name") result.sure++;
    }
  }
  result.times.sort((a, b) => a - b);
  return result;
}

export const at = (times: number[], share: number) => (times[Math.floor(times.length * share)] ?? 0).toFixed(1);

export async function report(notices: Db): Promise<string[]> {
  const lines: string[] = [];
  for (const set of ["dev", "test"] as const)
    for (const withModel of [true, false]) {
      const s = await score(notices, set, withModel);
      lines.push(
        `${set}, ${withModel ? "with the model number" : "brand and name only"}: ${s.found} of ${s.recalled} recalled found (${s.sure} for sure), ` +
          `${s.wrong} of ${s.harmless} harmless called recalled, ${s.look} to look at. ` +
          `${at(s.times, 0.5)} ms in the middle, ${at(s.times, 0.95)} ms at 95%`,
      );
    }
  return lines;
}
