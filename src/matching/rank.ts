import type { Match } from "./compare";

const RANK = { barcode: 0, model: 1, name: 2 } as const;
/** Name matches only ask a person to look, so a long tail of weak ones is noise. */
const MOST_NAME_MATCHES = 5;

/** Surest first, then closest, then newest. */
export function best<T extends { match: Match; date: Date }>(hits: T[]): T[] {
  const sorted = [...hits].sort(
    (a, b) => RANK[a.match.level] - RANK[b.match.level] || b.match.score - a.match.score || +b.date - +a.date,
  );
  let names = 0;
  return sorted.filter(({ match }) => match.level !== "name" || ++names <= MOST_NAME_MATCHES);
}
