import { barcodesIn, modelsIn, normalBarcode } from "./codes";
import { brandsIn, companyName, subjectOf, wordsOf } from "./names";
import type { CpscNotice, NhtsaNotice, Recall } from "./types";

const clean = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
const unique = (list: string[]) => [...new Set(list.filter(Boolean))];

export function fromCpsc(notice: CpscNotice): Recall {
  const description = clean(notice.Description);
  const names = unique((notice.Products ?? []).map((p) => clean(p.Name)));
  const companies = [notice.Manufacturers, notice.Importers, notice.Distributors].flatMap((list) =>
    (list ?? []).map((c) => companyName(clean(c.Name))),
  );
  const brands = brandsIn(description);
  return {
    _id: `cpsc-${notice.RecallNumber}`,
    agency: "CPSC",
    number: notice.RecallNumber,
    date: new Date(`${notice.RecallDate.slice(0, 10)}T00:00:00Z`),
    title: clean(notice.Title),
    url: notice.URL,
    description,
    products: names,
    companies: unique([...companies, ...brands]),
    barcodes: unique([
      ...(notice.ProductUPCs ?? []).map((u) => normalBarcode(u.UPC) ?? ""),
      ...barcodesIn(description),
    ]),
    models: modelsIn(`${names.join(". ")}. ${description}`),
    words: wordsOf([subjectOf(clean(notice.Title)), ...names, ...companies, ...brands].join(" ")),
    hazard: clean(notice.Hazards?.[0]?.Name),
    remedy: clean(notice.Remedies?.[0]?.Name),
    // Three are enough to recognise the thing. The notice itself has the rest.
    photos: (notice.Images ?? []).slice(0, 3).map((i) => ({ url: i.URL, caption: clean(i.Caption) })),
    cpsc: {
      units: clean(notice.Products?.[0]?.NumberOfUnits),
      soldAt: clean(notice.Retailers?.[0]?.Name),
      injuries: clean(notice.Injuries?.[0]?.Name),
      options: unique((notice.RemedyOptions ?? []).map((o) => clean(o.Option)).filter((o) => o.length < 25)),
    },
  };
}

/** NHTSA has no product field. The seat's name stands between "recalling certain" and "child seats". */
function seatNames(description: string): string {
  const named = description.match(
    /\bcertain\s+(.{3,240}?)\s+(?:rear|forward|infant|child|convertible|booster|car seat)/i,
  );
  return named?.[1] ?? "";
}

export function fromNhtsa(notice: NhtsaNotice): Recall {
  const description = clean(notice.defect_summary);
  return {
    _id: `nhtsa-${notice.nhtsa_id}`,
    agency: "NHTSA",
    number: notice.nhtsa_id,
    date: new Date(`${notice.report_received_date.slice(0, 10)}T00:00:00Z`),
    title: `${clean(notice.manufacturer)}: ${clean(notice.subject)}`,
    url: notice.recall_link.url,
    description,
    products: ["Child car seat"],
    companies: unique([companyName(clean(notice.manufacturer))]),
    barcodes: [],
    models: modelsIn(description),
    words: wordsOf(`${companyName(clean(notice.manufacturer))} child car seat booster ${seatNames(description)}`),
    hazard: clean(notice.consequence_summary),
    remedy: clean(notice.corrective_action),
    photos: [],
    nhtsa: {
      affected: Number(notice.potentially_affected) || 0,
      repairedPercent: notice.completion_rate === undefined ? null : Number(notice.completion_rate),
    },
  };
}
