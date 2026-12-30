import about from "../assets/data/about.json";
import type { Files } from "../src/data/db";
import { count, notice, type Place, page, saveNotices, searchFor } from "../src/data/notices";
import { fromCpsc } from "../src/matching/normalize";
import december from "./cpsc-december.json";
import { shippedFiles } from "./sqlite";

let files: Files;
beforeEach(async () => {
  files = await shippedFiles();
});

test("all notices are in the file that ships with the app", async () => {
  expect(await count(files.notices)).toBe(about.count);
  expect(about.count).toBeGreaterThan(10_000);
});

test("paging to the end shows every notice once, newest first", async () => {
  const seen: { id: string; date: string }[] = [];
  let place: Place | null = null;
  do {
    const { rows, next }: Awaited<ReturnType<typeof page>> = await page(files.notices, "", place, 500);
    seen.push(...rows);
    place = next;
  } while (place);
  expect(seen).toHaveLength(about.count);
  expect(new Set(seen.map((s) => s.id)).size).toBe(about.count);
  expect(seen.every((s, i) => i === 0 || s.date <= (seen[i - 1]?.date ?? ""))).toBe(true);
});

test("a notice that arrives while the list is open neither repeats a row nor hides one", async () => {
  const first = await page(files.notices, "", null, 20);
  const arrived = { ...fromCpsc(december[0] as never), _id: "cpsc-99999", date: new Date("2027-01-02") };
  await saveNotices(files.notices, [arrived]);
  const second = await page(files.notices, "", first.next, 20);
  const both = [...first.rows, ...second.rows].map((r) => r.id);
  expect(new Set(both).size).toBe(40);
  expect(both).not.toContain("cpsc-99999");
  expect((await page(files.notices, "", null, 1)).rows[0]?.id).toBe("cpsc-99999");
});

test("the search takes unfinished words, model numbers and accents", async () => {
  const ids = async (typed: string) => (await page(files.notices, typed, null, 100)).rows.map((r) => r.id);
  expect(await ids("dewalt saw bla")).toContain("cpsc-27141");
  expect(await ids("dwa11060")).toContain("cpsc-27141");
  expect(await ids("nutribullet 600")).toContain("cpsc-27122");
  expect(await ids("nutríbullet 600")).toContain("cpsc-27122");
});

test.each(['"', "fan AND", "a* OR b", "title : x", "(((", "NEAR(", "'; DROP TABLE notices", "-", "🙂"])(
  "typing %p is a search and never an error",
  async (typed) => {
    await expect(page(files.notices, typed, null)).resolves.toBeDefined();
  },
);

test("a search without a letter or a digit is no search", () => {
  expect(searchFor(" - ")).toBeNull();
});

test("a corrected notice is found by its new words and no longer by the old ones", async () => {
  const old = fromCpsc(december[0] as never);
  expect(old._id).toBe("cpsc-27141");
  const corrected = {
    ...old,
    title: "Black & Decker Recalls Zirconia Discs",
    companies: ["zirconia"],
    models: [],
    words: ["zirconia", "disc"],
  };
  expect(await saveNotices(files.notices, [corrected])).toBe(1);
  expect((await page(files.notices, "zirconia discs", null)).rows.map((r) => r.id)).toEqual(["cpsc-27141"]);
  expect((await page(files.notices, "dwa11060", null)).rows).toHaveLength(0);
  expect((await notice(files.notices, "cpsc-27141"))?.title).toContain("Zirconia");
  expect(await saveNotices(files.notices, [corrected])).toBe(0);
});
