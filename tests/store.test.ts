import type { Found } from "../src/data/home";
import { saveNotices } from "../src/data/notices";
import type { GetJson } from "../src/data/refresh";
import { fromCpsc, fromNhtsa } from "../src/matching/normalize";
import { add, check, checkIfOld, createStore } from "../src/store";
import december from "./cpsc-december.json";
import seats from "./nhtsa-seat.json";
import { emptyFiles } from "./sqlite";

const setUp = async () => {
  const files = await emptyFiles();
  await saveNotices(files.notices, [
    { ...fromCpsc(december[1] as never), _id: "cpsc-1", date: new Date("2026-11-20") },
    { ...fromNhtsa(seats[0] as never), _id: "nhtsa-1", date: new Date("2026-06-02") },
  ]);
  const get = jest.fn(async (url: string) => (url.includes("saferproducts") ? december : seats));
  const tell = jest.fn(async (_: Found[]) => {});
  const store = createStore({ files: async () => files, get: get as unknown as GetJson, tell });
  await store.dispatch(add({ title: "Saw blade", brand: "DeWalt", model: "DWA11060" }));
  return { store, get, tell };
};

test("a pull during the check at the start does not ask the agencies twice", async () => {
  const { store, get, tell } = await setUp();
  await Promise.all([store.dispatch(check()), store.dispatch(check())]);
  expect(get).toHaveBeenCalledTimes(2); // once for each agency
  expect(tell).toHaveBeenCalledTimes(1);
  expect(store.getState().home).toMatchObject({ checking: false, problem: null, newest: "2026-12-17" });
});

test("notices that were checked today are not fetched again at the next start", async () => {
  const { store, get } = await setUp();
  await store.dispatch(checkIfOld());
  await store.dispatch(checkIfOld());
  expect(get).toHaveBeenCalledTimes(2);
});
