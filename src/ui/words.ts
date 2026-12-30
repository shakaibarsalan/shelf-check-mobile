import { type Item, statusOf } from "../data/home";
import type { Level } from "../matching/compare";
import { subjectOf } from "../matching/names";

const MONTHS = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");

/** "2026-12-17" as "17 Dec 2026". The day of a notice is the agency's day, so no time zone may move it. */
export function dayOf(date: string): string {
  const [year, month, day] = date.slice(0, 10).split("-");
  return `${Number(day)} ${MONTHS[Number(month) - 1]} ${year}`;
}

/** A moment on this phone: "today at 21:05", "yesterday", or the date. */
export function whenOf(iso: string, now = new Date()): string {
  const then = new Date(iso);
  const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (then.getTime() >= midnight)
    return `today at ${String(then.getHours()).padStart(2, "0")}:${String(then.getMinutes()).padStart(2, "0")}`;
  if (then.getTime() >= midnight - 86_400_000) return "yesterday";
  return `${then.getDate()} ${MONTHS[then.getMonth()]} ${then.getFullYear()}`;
}

/** "Acme Recalls Fans Due to Fire Hazard" without the reason, which has its own place on the screen. */
export const headline = (title: string) => subjectOf(title).trim();

export const levelWords: Record<Level, string> = {
  barcode: "The notice lists this barcode",
  model: "The notice lists this model",
  name: "Same brand, similar thing",
};

export function statusLine(item: Item): string {
  const open = item.matches.filter((m) => m.answer !== "other");
  switch (statusOf(item.matches)) {
    case "clear":
      return "No notice fits";
    case "look":
      return open.length === 1 ? "1 notice to look at" : `${open.length} notices to look at`;
    case "recalled": {
      const [first] = open.filter((m) => m.level !== "name");
      if (!first) return "Recalled, you said it is this one";
      return first.level === "barcode" ? "Recalled, the barcode is listed" : "Recalled, the model is listed";
    }
  }
}

export function summary(items: Item[]): string {
  const to = items.filter((item) => statusOf(item.matches) === "recalled").length;
  const look = items.filter((item) => statusOf(item.matches) === "look").length;
  const things = items.length === 1 ? "1 thing" : `${items.length} things`;
  if (!to && !look) return `${things}, no notice fits`;
  return [things, to && `${to} recalled`, look && `${look} to look at`].filter(Boolean).join(", ");
}
