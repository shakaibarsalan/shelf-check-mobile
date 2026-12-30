/** Turns the ways a company is written into one brand name. */

const LEGAL =
  /\b(?:incorporated|inc|llc|l\.l\.c|ltd|limited|corporation|corp|company|co|gmbh|s\.a|n\.a|plc|lp|usa|u\.s\.a?|us|america|american|north|international|intl|group|holdings?|products?|industries|enterprises|manufacturing|mfg|brands?|the|dba|d\/b\/a)\b\.?/gi;

export function plain(text: string): string {
  return text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[\u2018\u2019']/g, "")
    .replace(/&/g, " and ")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** "Britax Child Safety, Inc., of Fort Mill, S.C." becomes "britax child safety". */
export function companyName(raw: string): string {
  const head = raw.split(/,?\s+(?:of|under|d\/b\/a|dba|doing business)\s+/i)[0] ?? raw;
  return plain(head.replace(/\([^)]*\)/g, " ").replace(LEGAL, " ")).replace(/^and | and$/g, "");
}

const SKIP = new Set(
  "a an and any all are at by certain certified for from in into is it its of off on only or out sold some that the their these this those to under up various with without new used recall recalls recalled recalling expand expands expanded expansion announce announces announced reannounce cpsc due because alert voluntary voluntarily model models number numbers series style item items product products brand branded size sizes color colors black white blue red green pink grey gray purple yellow orange brown silver gold set sets pack inch inches".split(
    " ",
  ),
);

/** What people write on a price sticker, and the word the notices use. */
const SAME: Record<string, string> = {
  bike: "bicycle",
  ebike: "bicycle",
  kid: "child",
  children: "child",
  childrens: "child",
  youth: "child",
  toddler: "child",
  boy: "child",
  boys: "child",
  girl: "child",
  girls: "child",
  infant: "baby",
  newborn: "baby",
  lawnmower: "mower",
  pajama: "sleepwear",
  pyjama: "sleepwear",
  hoodie: "sweatshirt",
  couch: "sofa",
  tv: "television",
  fridge: "refrigerator",
  playard: "playpen",
  fixture: "light",
  lamp: "light",
  knives: "knife",
  shelves: "shelf",
  atv: "vehicle",
  helicopters: "helicopter",
};

/** Cheap singular form, enough to let "strollers" meet "stroller" and "batteries" meet "battery". */
function singular(word: string): string {
  if (word.length < 4 || /(?:ss|us|is)$/.test(word)) return word;
  if (word.endsWith("ies")) return `${word.slice(0, -3)}y`;
  if (/(?:ch|sh|x|ss|z)es$/.test(word)) return word.slice(0, -2);
  return word.endsWith("s") ? word.slice(0, -1) : word;
}

/** Written as one word by some and as two by others. */
const JOINED =
  /\b(high|arm|wheel|push) (chair)|\b(chain) (saw)|\b(car) (seat)|\b(snow) (mobile|blower|board)|\b(dish) (washer)|\b(head) (phone)/g;

/** The words that say what a thing is. */
export function wordsOf(text: string): string[] {
  const words = plain(text)
    .replace(JOINED, (pair) => pair.replace(" ", ""))
    .split(" ")
    .filter((w) => w.length > 1 && !SKIP.has(w))
    .map(singular)
    .map((w) => SAME[w] ?? w);
  return [...new Set(words)];
}

/** A headline without its reason: "Acme Recalls Fans Due to Fire Hazard" keeps "Acme Recalls Fans". */
export function subjectOf(title: string): string {
  return title.split(/\s+(?:due to|because of|following|after)\s+|;|\s+(?:for|from)\s+[\w\s]*hazards?/i)[0] ?? title;
}

const PRINTED =
  /["\u201c]([^"\u201d]{2,40}?),?["\u201d]|((?:[A-Z][\w'\u2019&.-]*[ ,]*(?:and |& )?){1,6})(?:is |are )?(?:printed|stamped|imprinted|engraved|embossed|branded|brand\b|logo)/g;

/** Other things that are printed on products. */
const NOT_A_BRAND =
  /^(?:made in|distributed|sold|model|style|item|serial|date|lot|batch|size|warning|caution|\d)|^(?:china|taiwan|japan|korea|india|usa|inc|ltd|llc|vin|upc|sku|off|on|long|high|wide|home|general|non toxic|in diameter|child restraint systems)$/;

/** Brands that stand only in the description: 'sold under the Bed Tech brand', '"Uncle Mike's" is printed on the back'. */
export function brandsIn(description: string): string[] {
  const found = [...description.replace(/-(?=brand)/g, " ").matchAll(PRINTED)].flatMap((m) =>
    (m[1] ?? m[2] ?? "").split(/,| and | by /),
  );
  const names = found
    .map((name) => plain(name.replace(/^(?:The|These|This|All|Only|A)\s/, "")))
    .filter((n) => /[a-z]{3}/.test(n) && !NOT_A_BRAND.test(n));
  return [...new Set(names)].filter((n) => n.split(" ").length <= 4).slice(0, 12);
}
