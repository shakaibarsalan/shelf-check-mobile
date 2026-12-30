import { longBarcode, readBarcode } from "../src/matching/codes";

test("the camera's 13 digits and the printed 12 are one barcode", () => {
  expect(readBarcode("0840059614922")).toBe("840059614922");
  expect(readBarcode("8 40059 61492 2")).toBe("840059614922");
});

test("a digit that was read wrong is not a barcode", () => {
  expect(readBarcode("840059614923")).toBeUndefined();
  expect(readBarcode("84005961")).toBeUndefined();
  expect(readBarcode("")).toBeUndefined();
});

// One for each rule by which the zeros were left out.
test.each([
  ["04252614", "042100005264"],
  ["01234505", "012000003455"],
  ["01234531", "012300000451"],
  ["01234543", "012340000053"],
  ["01234565", "012345000065"],
])("the short barcode %s stands for %s", (short, long) => {
  expect(longBarcode(short)).toBe(long);
  expect(readBarcode(short)).toBe(long);
});

test("a short barcode with a wrong check digit is refused", () => {
  expect(longBarcode("04252615")).toBeUndefined();
});
