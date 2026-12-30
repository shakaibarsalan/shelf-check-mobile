import type { Notice } from "../matching/compare";
import type { Recall } from "../matching/types";
import { type Db, inTurn, type Value } from "./db";

/** One line in the list of notices. */
export interface NoticeRow {
  id: string;
  agency: "CPSC" | "NHTSA";
  date: string;
  title: string;
  photo: string | null;
}

export interface NoticeDetail extends NoticeRow {
  number: string;
  url: string;
  about: string;
  hazard: string;
  remedy: string;
  soldAt: string;
  units: string;
}

const ROW = "id, agency, date, title, photo";

const COLUMNS = [
  "id",
  "agency",
  "number",
  "date",
  "title",
  "url",
  "about",
  "hazard",
  "remedy",
  "sold_at",
  "units",
  "photo",
  "companies",
  "barcodes",
  "models",
  "words",
] as const;

export function toRow(recall: Recall): Value[] {
  const units =
    recall.cpsc?.units ?? (recall.nhtsa?.affected ? `${recall.nhtsa.affected.toLocaleString("en-US")} seats` : "");
  return [
    recall._id,
    recall.agency,
    recall.number,
    new Date(recall.date).toISOString().slice(0, 10),
    recall.title,
    recall.url,
    recall.description,
    recall.hazard,
    recall.remedy,
    recall.cpsc?.soldAt ?? "",
    units,
    recall.photos[0]?.url ?? null,
    JSON.stringify(recall.companies),
    JSON.stringify(recall.barcodes),
    JSON.stringify(recall.models),
    JSON.stringify(recall.words),
  ];
}

const changing = COLUMNS.filter((c) => c !== "id");

/** Adds a notice or corrects the one that is there. A notice that is there and the same is left alone. */
export const SAVE_NOTICE = `
  INSERT INTO notices (${COLUMNS.join(", ")}) VALUES (${COLUMNS.map(() => "?").join(", ")})
  ON CONFLICT (id) DO UPDATE SET ${changing.map((c) => `${c} = excluded.${c}`).join(", ")}
  WHERE ${changing.map((c) => `${c} IS NOT excluded.${c}`).join(" OR ")}`;

/** Returns how many notices were new or had been corrected. They wait in "unchecked" until checked() is called. */
export function saveNotices(db: Db, recalls: Recall[]): Promise<number> {
  return inTurn(db, async () => {
    let fresh = 0;
    for (const recall of recalls) if ((await db.runAsync(SAVE_NOTICE, toRow(recall))).changes) fresh++;
    return fresh;
  });
}

/** Text from the user, made safe for the index: every word quoted, the last one may be unfinished. */
export function searchFor(typed: string): string | null {
  const words =
    typed
      .normalize("NFKD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .match(/[a-z0-9]+/g) ?? [];
  if (!words.length) return null;
  return `{title companies models barcodes} : (${words.map((w, i) => `"${w}"${i === words.length - 1 ? "*" : ""}`).join(" AND ")})`;
}

export interface Place {
  date: string;
  n: number;
}

/**
 * One page of notices, newest first. Paging goes by the last row that was read and not by a row count,
 * so the thousandth page is as quick as the first, and a notice that arrives in between shifts nothing.
 */
export async function page(
  db: Db,
  typed: string,
  after: Place | null,
  size = 40,
): Promise<{ rows: NoticeRow[]; next: Place | null }> {
  const search = searchFor(typed);
  const where: string[] = [];
  const params: Value[] = [];
  if (search) {
    where.push("n IN (SELECT rowid FROM notice_index WHERE notice_index MATCH ?)");
    params.push(search);
  }
  if (after) {
    where.push("(date, n) < (?, ?)");
    params.push(after.date, after.n);
  }
  const rows = await db.getAllAsync<NoticeRow & { n: number }>(
    `SELECT n, ${ROW} FROM notices ${where.length ? `WHERE ${where.join(" AND ")}` : ""}
     ORDER BY date DESC, n DESC LIMIT ?`,
    [...params, size],
  );
  const last = rows.at(-1);
  return { rows, next: last && rows.length === size ? { date: last.date, n: last.n } : null };
}

export function notice(db: Db, id: string): Promise<NoticeDetail | null> {
  return db.getFirstAsync<NoticeDetail>(
    `SELECT ${ROW}, number, url, about, hazard, remedy, sold_at AS soldAt, units FROM notices WHERE id = ?`,
    [id],
  );
}

export function noticesById(db: Db, ids: string[]): Promise<NoticeRow[]> {
  return db.getAllAsync<NoticeRow>(`SELECT ${ROW} FROM notices WHERE id IN (SELECT value FROM json_each(?))`, [
    JSON.stringify(ids),
  ]);
}

/** Where each agency's notices end, so a refresh knows from which day on to ask. */
export async function newest(db: Db): Promise<Record<"CPSC" | "NHTSA", string>> {
  const rows = await db.getAllAsync<{ agency: "CPSC" | "NHTSA"; date: string }>(
    "SELECT agency, max(date) AS date FROM notices GROUP BY agency",
    [],
  );
  const day = (agency: string) => rows.find((r) => r.agency === agency)?.date ?? "1970-01-01";
  return { CPSC: day("CPSC"), NHTSA: day("NHTSA") };
}

export async function count(db: Db): Promise<number> {
  return (await db.getFirstAsync<{ c: number }>("SELECT count(*) AS c FROM notices", []))?.c ?? 0;
}

/** Only what comparing needs. */
export type Stored = Notice & { date: string };

async function stored(db: Db, where: string, params: Value[]): Promise<Stored[]> {
  const rows = await db.getAllAsync<Record<"id" | "date" | "companies" | "barcodes" | "models" | "words", string>>(
    `SELECT id, date, companies, barcodes, models, words FROM notices WHERE n IN (${where})`,
    params,
  );
  return rows.map((r) => ({
    _id: r.id,
    date: r.date,
    companies: JSON.parse(r.companies),
    barcodes: JSON.parse(r.barcodes),
    models: JSON.parse(r.models),
    words: JSON.parse(r.words),
  }));
}

export function candidates(db: Db, search: string): Promise<Stored[]> {
  return stored(db, "SELECT rowid FROM notice_index WHERE notice_index MATCH ?", [search]);
}

export function unchecked(db: Db): Promise<Stored[]> {
  return stored(db, "SELECT n FROM unchecked", []);
}

export async function checked(db: Db, notices: Stored[]): Promise<void> {
  const ids = JSON.stringify(notices.map((notice) => notice._id));
  await inTurn(db, () =>
    db.runAsync(
      "DELETE FROM unchecked WHERE n IN (SELECT n FROM notices WHERE id IN (SELECT value FROM json_each(?)))",
      [ids],
    ),
  );
}
