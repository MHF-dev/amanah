export type AssetKind =
  | "cash"
  | "bank"
  | "mobile"
  | "gold"
  | "silver"
  | "business"
  | "investment"
  | "propertyTrade"
  | "propertyPersonal"
  | "personal";

export type Karat = "k22" | "k21" | "k18" | "traditional";

export interface Asset {
  id: string;
  name: string;
  kind: AssetKind;
  /** Value in BDT (for everything except gold/silver). */
  value: number;
  /** Weight in grams (gold/silver only). */
  grams: number;
  karat: Karat;
  note: string;
}

export interface Liability {
  id: string;
  name: string;
  amount: number;
  /** Whether it is due now/within the year and so reduces zakatable wealth. */
  deductible: boolean;
  note: string;
}

export interface LoanPayment {
  id: string;
  date: string;
  amount: number;
  note: string;
}

export type LoanDirection = "given" | "taken";

export interface Loan {
  id: string;
  direction: LoanDirection;
  person: string;
  phone: string;
  amount: number;
  date: string;
  dueDate: string;
  witnesses: string;
  note: string;
  payments: LoanPayment[];
  /** Lender waived the rest (counts as sadaqah). */
  forgiven: boolean;
  forgivenDate: string;
  /** For loans given: count the outstanding amount in zakat (strong debt, dayn qawi). */
  includeInZakat: boolean;
}

export type ZakatCategory =
  | "fuqara"
  | "masakin"
  | "amilin"
  | "muallafa"
  | "riqab"
  | "gharimin"
  | "fisabilillah"
  | "ibnSabil";

export interface ZakatPayment {
  id: string;
  date: string;
  amount: number;
  recipient: string;
  category: ZakatCategory;
  note: string;
}

export type NisabBasis = "auto" | "silver" | "gold";

export interface Prices {
  /** BDT per vori (11.664 g), as published by BAJUS. */
  gold: Record<Karat, number>;
  silver: number;
  updatedAt: string;
}

export interface Settings {
  name: string;
  nisabBasis: NisabBasis;
  /** Gregorian ISO date on which wealth first reached nisab (start of the hawl). */
  hawlStart: string;
  /** Days added to the Umm al-Qura Hijri date to match local moon sighting. */
  hijriOffset: number;
  theme: Theme;
  /** Show a reminder notification this many days before the hawl completes (0 = off). */
  reminderDays: number;
}

export type Theme = "system" | "light" | "dark";

export interface Bequest {
  id: string;
  recipient: string;
  purpose: string;
  amount: number;
  /** A bequest to an heir only takes effect if the other heirs consent. */
  isHeir: boolean;
}

export interface Amanat {
  id: string;
  owner: string;
  description: string;
}

export interface Person {
  name: string;
  relation: string;
  phone: string;
}

export interface Will {
  fullName: string;
  fatherName: string;
  motherName: string;
  nid: string;
  address: string;
  gender: "male" | "female";
  /** Unpaid mahr owed to the wife — a debt paid before anything else. */
  mahrDue: number;
  /** Estimated funeral cost. */
  funeral: number;
  /** Unpaid zakat the testator asks to be paid (Hanafi: from the 1/3). */
  unpaidZakat: number;
  /** Fidya for missed prayers/fasts the testator asks to be paid (from the 1/3). */
  fidya: number;
  otherDues: string;
  bequests: Bequest[];
  amanat: Amanat[];
  heirs: Record<string, number>;
  includeShares: boolean;
  executor: Person;
  guardian: Person;
  funeralWishes: string;
  advice: string;
  witnesses: [string, string];
  place: string;
}

export interface AppData {
  version: 1;
  assets: Asset[];
  liabilities: Liability[];
  loans: Loan[];
  zakatPayments: ZakatPayment[];
  prices: Prices;
  settings: Settings;
  will: Will;
}
