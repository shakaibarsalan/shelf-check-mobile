import { compare, type Described, type Keys, keysOf, type Level, type Match, type Notice } from "../matching/compare";
import { matchesFor } from "../matching/lookup";
import { type Files, inTurn } from "./db";
import { type NoticeRow, noticesById } from "./notices";

export type Answer = "mine" | "other";

export interface ItemMatch {
  level: Level;
  why: string;
  foundAt: string;
  answer: Answer | null;
  notice: NoticeRow;
}

export interface Item {
  id: number;
  title: string;
  brand: string | null;
  model: string | null;
  barcode: string | null;
  addedAt: string;
  matches: ItemMatch[];
}

/** An item that a notice fits, found just now. */
export interface Found {
  itemId: number;
  item: string;
  noticeId: string;
  level: Level;
}

const RANK: Record<Level, number> = { barcode: 0, model: 1, name: 2 };
const orNull = (text: string | null | undefined) => text?.trim() || null;

/**
 * Compares and stores in one transaction. checkAll() uses the same queue, so for a notice that arrives in the
 * middle of this, either the item is already there to be compared or the notice is already there to be found.
 */
export function addItem(files: Files, typed: Described, now = new Date()): Promise<number> {
  const item = {
    title: typed.title.trim(),
    brand: orNull(typed.brand),
    model: orNull(typed.model),
    barcode: orNull(typed.barcode),
  };
  if (!item.title) return Promise.reject(new Error("An item needs a name"));
  return inTurn(files.home, async () => {
    const keys = keysOf(item);
    const matches = await matchesFor(files.notices, keys);
    const { lastInsertRowId: id } = await files.home.runAsync(
      "INSERT INTO items (title, brand, model, barcode, keys, added_at) VALUES (?, ?, ?, ?, ?, ?)",
      [item.title, item.brand, item.model, item.barcode, JSON.stringify(keys), now.toISOString()],
    );
    await saveMatches(files, id, matches, now);
    return id;
  });
}

/**
 * Returns the ids of the notices that are news for this item. A match that was there is news again only when a
 * corrected notice now proves more than before, and then the old answer no longer counts.
 */
async function saveMatches(files: Files, itemId: number, matches: Match[], now: Date): Promise<string[]> {
  const news: string[] = [];
  for (const match of matches) {
    const old = await files.home.getFirstAsync<{ level: Level }>(
      "SELECT level FROM matches WHERE item_id = ? AND notice_id = ?",
      [itemId, match.recallId],
    );
    if (old && RANK[old.level] <= RANK[match.level]) continue;
    await files.home.runAsync(
      `INSERT OR REPLACE INTO matches (item_id, notice_id, level, score, why, found_at, answer)
       VALUES (?, ?, ?, ?, ?, ?, NULL)`,
      [itemId, match.recallId, match.level, match.score, match.why, now.toISOString()],
    );
    news.push(match.recallId);
  }
  return news;
}

/** The other direction: everything at home against the notices that just came in. */
export function checkAll(files: Files, notices: Notice[], now = new Date()): Promise<Found[]> {
  return inTurn(files.home, async () => {
    const items = await files.home.getAllAsync<{ id: number; title: string; keys: string }>(
      "SELECT id, title, keys FROM items",
      [],
    );
    const found: Found[] = [];
    for (const item of items) {
      const keys = JSON.parse(item.keys) as Keys;
      const matches = notices.flatMap((notice) => compare(keys, notice) ?? []);
      const news = await saveMatches(files, item.id, matches, now);
      for (const { recallId, level } of matches)
        if (news.includes(recallId)) found.push({ itemId: item.id, item: item.title, noticeId: recallId, level });
    }
    return found.sort((a, b) => RANK[a.level] - RANK[b.level]);
  });
}

/** Everything at home against all notices. Needed once when a newer app brought a newer file of them. */
export function checkEverything(files: Files, now = new Date()): Promise<void> {
  return inTurn(files.home, async () => {
    const items = await files.home.getAllAsync<{ id: number; keys: string }>("SELECT id, keys FROM items", []);
    for (const item of items)
      await saveMatches(files, item.id, await matchesFor(files.notices, JSON.parse(item.keys)), now);
  });
}

export async function allItems(files: Files): Promise<Item[]> {
  const items = await files.home.getAllAsync<Omit<Item, "matches">>(
    "SELECT id, title, brand, model, barcode, added_at AS addedAt FROM items ORDER BY id DESC",
    [],
  );
  const matches = await files.home.getAllAsync<
    Omit<ItemMatch, "notice"> & { itemId: number; noticeId: string; score: number }
  >(
    `SELECT item_id AS itemId, notice_id AS noticeId, level, score, why, found_at AS foundAt, answer FROM matches
     ORDER BY CASE level WHEN 'barcode' THEN 0 WHEN 'model' THEN 1 ELSE 2 END, score DESC`,
    [],
  );
  const rows = await noticesById(files.notices, [...new Set(matches.map((m) => m.noticeId))]);
  const notices = new Map(rows.map((row) => [row.id, row]));
  return items.map((item) => ({
    ...item,
    matches: matches.flatMap(({ itemId, noticeId, score: _, ...match }) => {
      const notice = itemId === item.id ? notices.get(noticeId) : undefined;
      return notice ? [{ ...match, notice }] : [];
    }),
  }));
}

export async function answer(files: Files, itemId: number, noticeId: string, said: Answer | null): Promise<void> {
  await inTurn(files.home, () =>
    files.home.runAsync("UPDATE matches SET answer = ? WHERE item_id = ? AND notice_id = ?", [said, itemId, noticeId]),
  );
}

export async function removeItem(files: Files, id: number): Promise<void> {
  await inTurn(files.home, () => files.home.runAsync("DELETE FROM items WHERE id = ?", [id]));
}

export async function setting(files: Files, name: string): Promise<string | null> {
  const row = await files.home.getFirstAsync<{ value: string }>("SELECT value FROM settings WHERE name = ?", [name]);
  return row?.value ?? null;
}

export async function saveSetting(files: Files, name: string, value: string): Promise<void> {
  await inTurn(files.home, () =>
    files.home.runAsync("INSERT OR REPLACE INTO settings (name, value) VALUES (?, ?)", [name, value]),
  );
}

/**
 * recalled: the notice names this barcode or model, or the user said it is the same thing.
 * look:     a notice about something like it. The user has not said yet.
 * clear:    nothing fits, or everything that did was something else.
 */
export type Status = "recalled" | "look" | "clear";

export function statusOf(matches: Pick<ItemMatch, "level" | "answer">[]): Status {
  const open = matches.filter((m) => m.answer !== "other");
  if (open.some((m) => m.level !== "name" || m.answer === "mine")) return "recalled";
  return open.length ? "look" : "clear";
}
