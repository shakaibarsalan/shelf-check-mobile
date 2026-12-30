import type { Db } from "../data/db";
import { candidates } from "../data/notices";
import { compare, type Keys, type Match } from "./compare";
import { best } from "./rank";

const quoted = (list: string[]) => list.map((text) => `"${text}"`).join(" OR ");

/**
 * A full-text query for every notice that compare() could accept, and as few others as possible.
 * Everything in the keys is already reduced to letters, digits and spaces, so quoting it is enough.
 */
export function queryFor(keys: Keys): string | null {
  const ways: string[] = [];
  if (keys.barcode) ways.push(`barcodes : ("${keys.barcode}")`);
  if (keys.models.length) ways.push(`models : (${quoted(keys.models)})`);
  if (keys.brand.length) ways.push(`words : (${keys.brand.map((w) => `"${w}"`).join(" AND ")})`);
  if (keys.phrases.length) ways.push(`companies : (${quoted(keys.phrases)})`);
  return ways.length ? ways.map((way) => `(${way})`).join(" OR ") : null;
}

/** The matches for one item, surest first. */
export async function matchesFor(db: Db, keys: Keys): Promise<Match[]> {
  const query = queryFor(keys);
  if (!query) return [];
  const found = (await candidates(db, query)).flatMap((notice) => {
    const match = compare(keys, notice);
    return match ? [{ match, date: new Date(notice.date) }] : [];
  });
  return best(found).map((f) => f.match);
}
