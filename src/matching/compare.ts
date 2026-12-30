import { modelsIn, normalBarcode, normalModel } from "./codes";
import { plain, wordsOf } from "./names";
import type { Recall } from "./types";

/** What a shop knows about a thing on its shelf. Often only the first line of this. */
export interface Described {
  title: string;
  brand?: string | null | undefined;
  model?: string | null | undefined;
  barcode?: string | null | undefined;
}

/** The same thing, reduced to what can be looked up. Stored with the item, so new recalls can find it. */
export interface Keys {
  barcode: string | null;
  models: string[];
  brand: string[];
  words: string[];
  /** The brand as typed and as one word. Without a brand, runs of words from the title that could be one. */
  phrases: string[];
}

/**
 * barcode: the notice lists this barcode.
 * model:   the notice lists this model number and names the same brand.
 * name:    same brand and same kind of thing, but nothing that proves it. A person has to look.
 */
export type Level = "barcode" | "model" | "name";

export interface Match {
  recallId: string;
  level: Level;
  score: number;
  why: string;
}

export function keysOf(item: Described): Keys {
  const brand = plain(item.brand ?? "");
  const typed = item.model ? [normalModel(item.model)] : [];
  // Shops often write the model number into the title, with or without the word "model".
  const inTitle = [...item.title.matchAll(/[A-Za-z0-9][A-Za-z0-9\-/.]*[A-Za-z0-9]/g)].flatMap(([t]) =>
    modelsIn(`model ${t}`),
  );
  return {
    barcode: item.barcode ? (normalBarcode(item.barcode) ?? null) : null,
    models: [...new Set([...typed, ...inTitle])].filter((m) => m.length >= 3),
    brand: wordsOf(item.brand ?? ""),
    words: wordsOf(`${item.brand ?? ""} ${item.title}`),
    phrases: brand ? [...new Set([brand, brand.replaceAll(" ", "")])] : phrasesOf(item.title),
  };
}

function phrasesOf(title: string): string[] {
  const words = plain(title).split(" ").slice(0, 20);
  const runs = words.flatMap((_, i) => [1, 2, 3, 4].map((n) => words.slice(i, i + n).join(" ")));
  return [...new Set(runs)].filter((run) => run.length > 2);
}

export type Notice = Pick<Recall, "_id" | "barcodes" | "models" | "words" | "companies">;

/** The brand words that item and notice share, or null when the notice is about another brand. */
function sharedBrand(keys: Keys, notice: Notice): string[] | null {
  if (keys.brand.length && keys.brand.every((w) => notice.words.includes(w))) return keys.brand;
  const named = notice.companies.find((company) => keys.phrases.includes(company));
  return named ? [...keys.brand, ...wordsOf(named)] : null;
}

/** Compares one item with one notice. The same function runs for a new item and for a new notice. */
export function compare(keys: Keys, notice: Notice): Match | null {
  if (keys.barcode && notice.barcodes.includes(keys.barcode))
    return { recallId: notice._id, level: "barcode", score: 1, why: `Barcode ${keys.barcode} is listed in the notice` };

  const brand = sharedBrand(keys, notice);
  const model = keys.models.find((m) => notice.models.includes(m));
  if (model && brand)
    return {
      recallId: notice._id,
      level: "model",
      score: 1,
      why: `Model ${model} is listed, and the brand is the same`,
    };

  const kind = keys.words.filter((w) => !keys.brand.includes(w) && !brand?.includes(w) && !/^\d+$/.test(w));
  const shared = kind.filter((w) => notice.words.includes(w));
  const share = kind.length ? shared.length / kind.length : 0;
  if (model && shared.length)
    return {
      recallId: notice._id,
      level: "name",
      score: 0.9,
      why: `Model ${model} is listed, but the brand could not be checked`,
    };
  if (brand && (shared.length >= 2 || share >= 0.5))
    return {
      recallId: notice._id,
      level: "name",
      score: 0.8 * share,
      why: `Same brand, and both say ${shared.join(", ")}`,
    };
  return null;
}
