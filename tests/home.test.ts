import { type Files, inTurn } from "../src/data/db";
import { addItem, allItems, answer, checkAll, checkEverything, removeItem, statusOf } from "../src/data/home";
import { saveNotices, unchecked } from "../src/data/notices";
import { fromCpsc } from "../src/matching/normalize";
import december from "./cpsc-december.json";
import { emptyFiles, shippedFiles } from "./sqlite";

const [blades, stoves] = december.map((n) => fromCpsc(n as never));
if (!blades || !stoves) throw new Error("fixtures are missing");
const saw = { title: "Saw blade 10 inch", brand: "DeWalt", model: "DWA11060" };
const only = async (files: Files) => {
  const [item] = await allItems(files);
  if (!item) throw new Error("nothing at home");
  return item;
};

describe("with the shipped notices", () => {
  let files: Files;
  beforeAll(async () => {
    files = await shippedFiles();
  });

  test.each([
    ["barcode", { title: "Ceiling fan", barcode: "840059614922" }, "cpsc-26702"],
    ["model", { title: "Infant car seat", brand: "Britax", model: "E1A183F" }, "nhtsa-17C002000"],
    ["model", saw, "cpsc-27141"],
    ["name", { title: "Blender", brand: "Nutribullet" }, "cpsc-27122"],
  ] as const)("finds a notice by its %s", async (level, typed, id) => {
    const itemId = await addItem(files, typed);
    const item = (await allItems(files)).find((i) => i.id === itemId);
    const match = item?.matches.find((m) => m.notice.id === id);
    expect(match?.level).toBe(level);
    expect(statusOf(item?.matches ?? [])).toBe(level === "name" ? "look" : "recalled");
  });

  test("leaves a harmless thing alone", async () => {
    const itemId = await addItem(files, { title: "Paper clips", brand: "Dahle" });
    expect((await allItems(files)).find((i) => i.id === itemId)?.matches).toEqual([]);
  });
});

test("something else stays something else when the same notice is compared again", async () => {
  const files = await emptyFiles();
  await saveNotices(files.notices, [blades]);
  await addItem(files, { title: "Circular saw blades for wood", brand: "DeWalt" });
  expect((await only(files)).matches.map((m) => m.level)).toEqual(["name"]);

  await answer(files, (await only(files)).id, blades._id, "other");
  expect(statusOf((await only(files)).matches)).toBe("clear");
  expect(await checkAll(files, await unchecked(files.notices))).toEqual([]);
  await checkEverything(files);
  expect(statusOf((await only(files)).matches)).toBe("clear");
});

test("after an app update the things at home are compared with the notices in the new file", async () => {
  const files = await emptyFiles();
  await addItem(files, saw);
  await saveNotices(files.notices, [blades]);
  await checkEverything(files);
  expect((await only(files)).matches.map((m) => m.notice.id)).toEqual([blades._id]);
});

test("a corrected notice that now lists the model asks again", async () => {
  const files = await emptyFiles();
  await saveNotices(files.notices, [{ ...blades, models: [] }]);
  await addItem(files, saw);
  const { id, matches } = await only(files);
  expect(matches.map((m) => m.level)).toEqual(["name"]);
  await answer(files, id, blades._id, "other");

  await saveNotices(files.notices, [blades]);
  const found = await checkAll(files, await unchecked(files.notices));
  expect(found).toEqual([{ itemId: id, item: "Saw blade 10 inch", noticeId: blades._id, level: "model" }]);
  expect((await only(files)).matches[0]).toMatchObject({ level: "model", answer: null });
});

test("removing a thing removes its matches", async () => {
  const files = await emptyFiles();
  await saveNotices(files.notices, [blades]);
  const id = await addItem(files, saw);
  await removeItem(files, id);
  expect(await allItems(files)).toEqual([]);
  expect(await files.home.getAllAsync("SELECT * FROM matches", [])).toEqual([]);
});

test("a thing needs a name", async () => {
  await expect(addItem(await emptyFiles(), { title: "  " })).rejects.toThrow("name");
});

// The order that used to lose one: the add looks at the notices, the notice comes in, the add saves the item.
test.each([0, 1, 2, 3, 4, 5, 6, 8, 10])("a notice that arrives %i steps into an add is not missed", async (steps) => {
  const files = await emptyFiles();
  const adding = addItem(files, saw);
  for (let i = 0; i < steps; i++) await new Promise((resolve) => setImmediate(resolve));
  await saveNotices(files.notices, [blades]);
  await checkAll(files, await unchecked(files.notices));
  await adding;
  expect((await only(files)).matches.map((m) => m.notice.id)).toEqual([blades._id]);
});

test("transactions wait for each other, and one that fails does not stop the next", async () => {
  const { home } = await emptyFiles();
  const put = (name: string, fail = false) =>
    inTurn(home, async () => {
      await home.runAsync("INSERT INTO settings (name, value) VALUES (?, '')", [name]);
      if (fail) throw new Error("no");
    });
  const results = await Promise.allSettled([put("a"), put("b", true), put("c")]);
  expect(results.map((r) => r.status)).toEqual(["fulfilled", "rejected", "fulfilled"]);
  expect(await home.getAllAsync("SELECT name FROM settings ORDER BY name", [])).toEqual([{ name: "a" }, { name: "c" }]);
});
