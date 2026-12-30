import type { Files } from "../src/data/db";
import { addItem, allItems, setting } from "../src/data/home";
import { count, saveNotices, unchecked } from "../src/data/notices";
import { cpscUrl, type GetJson, getJson, nhtsaUrl, refresh } from "../src/data/refresh";
import { fromCpsc, fromNhtsa } from "../src/matching/normalize";
import december from "./cpsc-december.json";
import seats from "./nhtsa-seat.json";
import { emptyFiles } from "./sqlite";

/** The answers are real ones, saved from both agencies. */
const agencies =
  (down: ("CPSC" | "NHTSA")[] = []): GetJson =>
  async <T>(url: string) => {
    const agency = url.includes("saferproducts.gov") ? "CPSC" : "NHTSA";
    if (down.includes(agency)) throw new Error("503");
    return (agency === "CPSC" ? december : seats) as T;
  };

let files: Files;
beforeEach(async () => {
  files = await emptyFiles();
  // As the phone was in November: one older notice of each agency.
  await saveNotices(files.notices, [
    { ...fromCpsc(december[1] as never), _id: "cpsc-1", date: new Date("2026-11-20") },
    { ...fromNhtsa(seats[0] as never), _id: "nhtsa-1", date: new Date("2026-06-02") },
  ]);
  await addItem(files, { title: "Saw blade", brand: "DeWalt", model: "DWA11060" });
});

test("a new notice finds what is at home, once", async () => {
  const first = await refresh(files, agencies(), new Date("2026-12-30T10:00:00Z"));
  expect(first).toMatchObject({ notices: 4, silent: [] });
  expect(first.found).toEqual([{ itemId: 1, item: "Saw blade", noticeId: "cpsc-27141", level: "model" }]);
  expect(await setting(files, "checked_at")).toBe("2026-12-30T10:00:00.000Z");
  expect(await unchecked(files.notices)).toEqual([]);

  expect(await refresh(files, agencies())).toEqual({ notices: 0, found: [], silent: [] });
});

test("each agency is asked from a month before its own newest notice", async () => {
  const asked: string[] = [];
  await refresh(files, async <T>(url: string) => {
    asked.push(url);
    return [] as T;
  });
  expect(asked).toEqual([cpscUrl("2026-10-21"), nhtsaUrl("2026-05-03")]);
});

test("when one agency is silent the other one still counts, and the check does not count as done", async () => {
  const result = await refresh(files, agencies(["NHTSA"]));
  expect(result).toMatchObject({ notices: 3, silent: ["NHTSA"] });
  expect(result.found).toHaveLength(1);
  expect(await setting(files, "checked_at")).toBeNull();
});

test("without a connection nothing changes", async () => {
  await expect(refresh(files, agencies(["CPSC", "NHTSA"]))).rejects.toThrow("No agency answered");
  expect(await count(files.notices)).toBe(2);
  expect((await allItems(files))[0]?.matches).toEqual([]);
});

test("stopped between saving and comparing, the next refresh catches up", async () => {
  await saveNotices(files.notices, [
    ...december.map((n) => fromCpsc(n as never)),
    ...seats.map((n) => fromNhtsa(n as never)),
  ]);
  // The phone stops the app here. Later nothing is new any more, and the saw blade must still be found.
  const later = await refresh(files, agencies());
  expect(later.notices).toBe(0);
  expect(later.found.map((f) => f.noticeId)).toEqual(["cpsc-27141"]);
});

test("a notice that is corrected twice before anything is compared is still only one", async () => {
  const [blades] = december.map((n) => fromCpsc(n as never));
  if (!blades) throw new Error("fixture is missing");
  for (const title of ["DeWalt blades", "DeWalt saw blades"]) await saveNotices(files.notices, [{ ...blades, title }]);
  expect((await unchecked(files.notices)).filter((n) => n._id === blades._id)).toHaveLength(1);
});

describe("asking an agency", () => {
  const answers = (...list: (number | "offline")[]) => {
    const fetch = jest.fn(async () => {
      const next = list.shift();
      if (next === "offline") throw new TypeError("Network request failed");
      return { ok: next === 200, status: next, json: async () => ["ok"] } as Response;
    });
    global.fetch = fetch as unknown as typeof global.fetch;
    return fetch;
  };

  test("tries again after a 503 and after a lost connection", async () => {
    const fetch = answers(503, "offline", 200);
    await expect(getJson("https://agency.test", 3, 1)).resolves.toEqual(["ok"]);
    expect(fetch).toHaveBeenCalledTimes(3);
  });

  test("does not repeat a question that was refused", async () => {
    const fetch = answers(404, 200);
    await expect(getJson("https://agency.test", 3, 1)).rejects.toThrow("404");
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("gives up after the last try", async () => {
    const fetch = answers(503, 503, 503, 200);
    await expect(getJson("https://agency.test", 3, 1)).rejects.toThrow("503");
    expect(fetch).toHaveBeenCalledTimes(3);
  });
});
