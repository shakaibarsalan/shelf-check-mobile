import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { gunzipSync } from "node:zlib";
import { SAVE_NOTICE, toRow } from "../src/data/notices";
import { NOTICES_SCHEMA } from "../src/data/schema";
import type { Recall } from "../src/matching/types";

/**
 * Builds the notices file that ships inside the app.
 *   npm run notices                              from the copy kept in the shelf-check repository
 *   npm run notices -- --from recalls.jsonl.gz   from a local file
 *   npm run notices -- --until 2026-12-01        as the app would have been on that day
 */
const SOURCE =
  "https://raw.githubusercontent.com/shakaibarsalan/shelf-check/e1e53aa1de73ddd1ee801c2faa2021b777df5ffa/data/recalls.jsonl.gz";
const option = (name: string) => {
  const at = process.argv.indexOf(`--${name}`);
  return at < 0 ? undefined : process.argv[at + 1];
};

const from = option("from");
const packed = from ? readFileSync(from) : Buffer.from(await (await fetch(SOURCE)).arrayBuffer());
const until = option("until") ?? "9999";
const recalls = gunzipSync(packed)
  .toString("utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line) as Recall)
  .filter((r) => String(r.date).slice(0, 10) <= until)
  .sort((a, b) => String(a.date).localeCompare(String(b.date)) || a._id.localeCompare(b._id));

const file = "assets/data/notices.db";
mkdirSync("assets/data", { recursive: true });
rmSync(file, { force: true });
const db = new DatabaseSync(file);
db.exec(NOTICES_SCHEMA);
db.exec("BEGIN");
const save = db.prepare(SAVE_NOTICE);
for (const recall of recalls) save.run(...toRow(recall));
// These are what an item is compared with when it is added, so none of them is waiting.
db.exec("DELETE FROM unchecked");
db.exec("COMMIT");
db.exec("INSERT INTO notice_index (notice_index) VALUES ('optimize')");
db.exec("VACUUM");
db.close();

// The phone keeps a copy under this name, so any change to the file, also to its tables, brings a new copy.
const version = createHash("sha256").update(readFileSync(file)).digest("hex").slice(0, 10);
const count = recalls.length;
const withBarcode = recalls.filter((r) => r.barcodes.length).length;
const newest = String(recalls.at(-1)?.date).slice(0, 10);
writeFileSync("assets/data/about.json", `${JSON.stringify({ version, newest, count, withBarcode }, null, 2)}\n`);
console.log(`${recalls.length} notices up to ${newest}, ${(statSync(file).size / 1e6).toFixed(1)} MB`);
