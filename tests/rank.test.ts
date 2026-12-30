import type { Level } from "../src/matching/compare";
import { best } from "../src/matching/rank";

const hit = (recallId: string, level: Level, score: number, date: string) => ({
  match: { recallId, level, score, why: "" },
  date: new Date(date),
});

test("a listed barcode comes before a listed model, however new the other notice is", () => {
  const order = best([
    hit("model", "model", 1, "2026-12-17"),
    hit("name", "name", 0.8, "2026-12-18"),
    hit("barcode", "barcode", 1, "2009-01-01"),
  ]);
  expect(order.map((o) => o.match.recallId)).toEqual(["barcode", "model", "name"]);
});

test("at most five notices that only sound alike, and the newer one first among equals", () => {
  const many = Array.from({ length: 8 }, (_, i) => hit(`${i}`, "name", 0.4, `202${i}-01-01`));
  expect(best(many).map((o) => o.match.recallId)).toEqual(["7", "6", "5", "4", "3"]);
});
