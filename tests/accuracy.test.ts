import { score } from "../evals/score";
import { shippedFiles } from "./sqlite";

/** The same numbers that shelf-check reaches on MongoDB with these 100 listings. */
test("finds as many recalled products as the shop version, and calls nothing harmless recalled", async () => {
  const { notices } = await shippedFiles();
  expect(await score(notices, "test", true)).toMatchObject({
    recalled: 60,
    found: 53,
    sure: 18,
    harmless: 40,
    look: 8,
    wrong: 0,
  });
  expect(await score(notices, "test", false)).toMatchObject({
    recalled: 60,
    found: 47,
    sure: 0,
    harmless: 40,
    look: 8,
    wrong: 0,
  });
});
