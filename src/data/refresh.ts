import { fromCpsc, fromNhtsa } from "../matching/normalize";
import type { CpscNotice, NhtsaNotice, Recall } from "../matching/types";
import type { Files } from "./db";
import { checkAll, type Found, saveSetting } from "./home";
import { checked, newest, saveNotices, unchecked } from "./notices";

export type GetJson = <T>(url: string) => Promise<T>;

const CPSC = "https://www.saferproducts.gov/RestWebServices/Recall";
const NHTSA = "https://data.transportation.gov/resource/6axg-epim.json";
/** Agencies correct recent notices, so each refresh reads the last month again. */
const LOOK_BACK_DAYS = 30;

/** Both agencies answer 503 now and then, and a phone loses its connection. */
export async function getJson<T>(url: string, tries = 3, pause = 1500): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    const stop = new AbortController();
    const timer = setTimeout(() => stop.abort(), 45_000);
    try {
      const response = await fetch(url, { signal: stop.signal });
      if (response.ok) return (await response.json()) as T;
      if (response.status < 500 && response.status !== 429) throw new Refused(`The agency answered ${response.status}`);
      throw new Error(`The agency answered ${response.status}`);
    } catch (error) {
      if (attempt >= tries || error instanceof Refused) throw error;
    } finally {
      clearTimeout(timer);
    }
    await new Promise((resolve) => setTimeout(resolve, pause * attempt));
  }
}
class Refused extends Error {}

function monthBefore(day: string): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) - LOOK_BACK_DAYS * 86_400_000).toISOString().slice(0, 10);
}

export function cpscUrl(since: string): string {
  return `${CPSC}?format=json&RecallDateStart=${since}`;
}

export function nhtsaUrl(since: string): string {
  const where = `recall_type='Child Seat' and report_received_date >= '${since}'`;
  return `${NHTSA}?$limit=5000&$where=${encodeURIComponent(where)}`;
}

export interface Refreshed {
  /** Notices that were new or had been corrected. */
  notices: number;
  /** What they mean for the things at home. */
  found: Found[];
  /** Agencies that did not answer. The other one's notices are in all the same. */
  silent: string[];
}

/** Fetches what is new, stores it, and compares it with everything at home. */
export async function refresh(files: Files, get: GetJson = getJson, now = new Date()): Promise<Refreshed> {
  const last = await newest(files.notices);
  const asked = await Promise.allSettled([
    get<CpscNotice[]>(cpscUrl(monthBefore(last.CPSC))).then((list) => list.map(fromCpsc)),
    get<NhtsaNotice[]>(nhtsaUrl(monthBefore(last.NHTSA))).then((list) => list.map(fromNhtsa)),
  ]);
  const arrived: Recall[] = asked.flatMap((a) => (a.status === "fulfilled" ? a.value : []));
  const silent = ["CPSC", "NHTSA"].filter((_, i) => asked[i]?.status === "rejected");
  if (silent.length === asked.length) throw new Error("No agency answered");

  const notices = await saveNotices(files.notices, arrived);
  // Read back from the file: this also picks up what an earlier refresh stored and did not get to compare.
  const waiting = await unchecked(files.notices);
  const found = await checkAll(files, waiting, now);
  await checked(files.notices, waiting);
  // One silent agency is not a full check, so the date stays and the next start tries again.
  if (!silent.length) await saveSetting(files, "checked_at", now.toISOString());
  return { notices, found, silent };
}
