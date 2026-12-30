/** Barcodes and model numbers, pulled out of the free text of a recall notice. */

/** True when the last digit of a UPC-A, EAN-13 or GTIN-14 is the right check digit. */
export function validBarcode(digits: string): boolean {
  if (!/^\d{12,14}$/.test(digits) || /^0+$/.test(digits)) return false;
  const body = digits.slice(0, -1).split("").reverse();
  const sum = body.reduce((total, d, i) => total + Number(d) * (i % 2 === 0 ? 3 : 1), 0);
  return (10 - (sum % 10)) % 10 === Number(digits.at(-1));
}

/** One form for the same barcode: a 12-digit UPC and its 13-digit EAN differ only by a leading zero. */
export function normalBarcode(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, "");
  if (!validBarcode(digits)) return undefined;
  return digits.replace(/^0+/, "").padStart(12, "0");
}

/**
 * Small packs carry a UPC-E, a UPC-A with its zeros pressed out. The notices only print the long form,
 * so 04252614 has to become 042100005264 before anything can be found.
 */
export function longBarcode(short: string): string | undefined {
  const m = /^([01])(\d{5})(\d)(\d)$/.exec(short);
  if (!m) return undefined;
  const [, system = "", d = "", last = "", check = ""] = m;
  const body =
    last <= "2"
      ? `${d.slice(0, 2)}${last}0000${d.slice(2)}`
      : last === "3"
        ? `${d.slice(0, 3)}00000${d.slice(3)}`
        : last === "4"
          ? `${d.slice(0, 4)}00000${d.slice(4)}`
          : `${d}0000${last}`;
  const long = `${system}${body}${check}`;
  return validBarcode(long) ? long : undefined;
}

/** What the camera or the user gives, as the one form that is compared. Undefined when a digit was read wrong. */
export function readBarcode(raw: string): string | undefined {
  const digits = raw.replace(/\D/g, "");
  return normalBarcode(digits.length === 8 ? (longBarcode(digits) ?? "") : digits);
}

/** Notices print barcodes as 840059614922, 0-74590-87541-6 or 0 74590 87541 6. */
export function barcodesIn(text: string): string[] {
  const found = new Set<string>();
  if (!/\bUPC|\bbar ?code|\bGTIN|\bEAN\b/i.test(text)) return [];
  for (const [run] of text.matchAll(/(?<![\w-])\d(?:[ -]{0,2}\d){11,13}(?![\w-])/g)) {
    const code = normalBarcode(run);
    if (code) found.add(code);
  }
  return [...found];
}

/** "E1A-183F", "e1a183f" and "E1A 183F" are the same model. */
export function normalModel(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "");
}

const CUE = /\b(?:models?|items?|styles?|skus?|part|product|catalog)\b(?:\s+(?:numbers?|nos?\.?|#|codes?))?/gi;
const UNIT =
  /^\d+(?:[.,/]\d+)?-?(?:in|inch|inches|ft|foot|feet|cm|mm|m|v|volt|volts|w|watt|watts|oz|ounce|ounces|lb|lbs|pound|pounds|gal|gallon|gallons|qt|quart|quarts|piece|pieces|pc|pcs|pack|count|year|years|month|months|day|days|hp|cc|btu|amp|amps|ah|mah|hz|psi|st|nd|rd|th|t|x|k)$/i;
const DATE = /^(?:\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?|(?:19|20)\d{2}(?:[/-](?:\d{2}|(?:19|20)\d{2}))?)$/;

const PHONE = /^(?:1-)?(?:\d{3}-)?\d{3}-\d{4}$|^(?:1-)?8\d{2}-/;
/** The agency's own zip code closes most notices from before 2000. */
const AGENCY_ZIP = "20207";

function looksLikeModel(token: string): boolean {
  if (!/\d/.test(token) || UNIT.test(token) || DATE.test(token) || PHONE.test(token)) return false;
  if (token === AGENCY_ZIP || /^\d+-?model$/i.test(token)) return false;
  const plain = normalModel(token);
  if (plain.length < 4 || plain.length > 20) return false;
  // A long run of digits is a barcode.
  return !/^\d{10,}$/.test(plain);
}

/**
 * Model numbers follow a word such as "model" or "item number" and often run on as a list.
 * Reading stops at serial numbers, date codes and prices, which look alike but mean something else.
 */
export function modelsIn(text: string): string[] {
  const found = new Set<string>();
  for (const cue of text.matchAll(CUE)) {
    const after = text.slice(cue.index + cue[0].length, cue.index + cue[0].length + 600);
    const stop = after.search(/\b(?:serial|date codes?|lot|batch|manufactured|sold|UPC|between|measur\w+|call)\b|\$/i);
    const list = stop < 0 ? after : after.slice(0, stop);
    // "CRF250R/RX/RWE" is a family: keep the full name and the first member.
    for (const [token] of list.matchAll(/[A-Za-z0-9][A-Za-z0-9\-/.]*[A-Za-z0-9]/g))
      for (const name of new Set([token, token.split("/")[0] ?? token]))
        if (looksLikeModel(name)) found.add(normalModel(name));
  }
  // Capitals and digits in one word, such as HRN216, are a model number without any cue before them.
  for (const [token] of text
    .slice(0, 800)
    .matchAll(/(?<![\w-])(?=[A-Z0-9-]*[A-Z])(?=[A-Z0-9-]*\d)[A-Z0-9][A-Z0-9-]{3,}(?![\w-])/g))
    if (looksLikeModel(token)) found.add(normalModel(token));
  return [...found];
}
