interface Named {
  Name: string | null;
}

/** The parts of a CPSC recall record that are used here. */
export interface CpscNotice {
  RecallNumber: string;
  RecallDate: string;
  Title: string;
  Description: string | null;
  URL: string;
  Products?: { Name: string | null; NumberOfUnits?: string | null }[];
  Manufacturers?: Named[];
  Importers?: Named[];
  Distributors?: Named[];
  Retailers?: Named[];
  Hazards?: Named[];
  Remedies?: Named[];
  Injuries?: Named[];
  Images?: { URL: string; Caption: string | null }[];
  ProductUPCs?: { UPC: string }[];
  RemedyOptions?: { Option: string }[];
}

/** One row of NHTSA's recall table. */
export interface NhtsaNotice {
  report_received_date: string;
  nhtsa_id: string;
  recall_link: { url: string };
  manufacturer: string;
  subject: string;
  defect_summary?: string;
  consequence_summary?: string;
  corrective_action?: string;
  potentially_affected?: string;
  completion_rate?: string;
}

/**
 * One recall in MongoDB. The shared fields are what stock is matched on.
 * What only one agency publishes stays in that agency's own sub-document.
 */
export interface Recall {
  _id: string;
  agency: "CPSC" | "NHTSA";
  number: string;
  date: Date;
  title: string;
  url: string;
  description: string;
  products: string[];
  companies: string[];
  barcodes: string[];
  models: string[];
  /** Words from the headline, product and company names. Matching by name runs on these. */
  words: string[];
  hazard: string;
  remedy: string;
  photos: { url: string; caption: string }[];
  cpsc?: { units: string; soldAt: string; injuries: string; options: string[] };
  nhtsa?: { affected: number; repairedPercent: number | null };
}
