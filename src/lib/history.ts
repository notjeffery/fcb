// ---------------------------------------------------------------------------
// Backdated transaction history generator (server-side use only).
// Produces realistic-looking credits/debits spread over the last N months.
// The running balance never goes below zero: any debit that would overdraw
// the account is skipped.
// ---------------------------------------------------------------------------

export type GeneratedTx = {
  type: "credit" | "debit";
  amount: number;
  category: string;
  description: string;
  created_at: string; // ISO, UTC
};

// Small seeded PRNG so a given input is reproducible in tests.
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const round2 = (n: number) => Math.round(n * 100) / 100;

const GROCERY = ["Whole Foods Market", "Trader Joe's", "Kroger", "Costco Wholesale", "Safeway"];
const DINING = ["Chipotle", "Starbucks", "Panera Bread", "Shake Shack", "Local Bistro"];
const SHOPPING = ["Amazon.com", "Target", "Best Buy", "H&M", "Nike Store"];
const TRANSPORT = ["Shell Fuel", "Uber Ride", "Lyft Ride", "Metro Transit", "Chevron Fuel"];
const ENTERTAINMENT = ["Netflix", "Spotify", "AMC Theatres", "Steam Games", "Apple Services"];

export function generateHistory(opts: {
  months: number;
  monthlyIncome: number;
  openingBalance?: number;
  now?: Date;
  seed?: number;
}): GeneratedTx[] {
  const months = Math.min(Math.max(Math.floor(opts.months), 1), 36);
  const income = opts.monthlyIncome > 0 ? opts.monthlyIncome : 3500;
  const now = opts.now ?? new Date();
  const rand = mulberry32(opts.seed ?? Math.floor(Math.random() * 1e9));
  const pick = <T,>(arr: T[]) => arr[Math.floor(rand() * arr.length)];
  const between = (lo: number, hi: number) => lo + rand() * (hi - lo);

  const raw: GeneratedTx[] = [];
  const at = (y: number, m: number, d: number, hour = 9 + Math.floor(rand() * 10)) =>
    new Date(Date.UTC(y, m, d, hour, Math.floor(rand() * 60), Math.floor(rand() * 60)));
  const push = (
    when: Date,
    type: "credit" | "debit",
    amount: number,
    category: string,
    description: string
  ) => {
    if (when.getTime() >= now.getTime()) return; // never in the future
    const a = round2(amount);
    if (a <= 0) return;
    raw.push({ type, amount: a, category, description, created_at: when.toISOString() });
  };

  for (let i = months; i >= 0; i--) {
    const base = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - i, 1));
    const y = base.getUTCFullYear();
    const m = base.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
    // Skip the part of the oldest month that falls before the window start.
    const startDay = i === months ? Math.min(now.getUTCDate(), daysInMonth) : 1;
    const day = (d: number) => Math.min(Math.max(d, startDay), daysInMonth);

    // Income: paychecks (semi-monthly when the oldest month starts mid-way is fine).
    if (i === months) {
      push(at(y, m, day(startDay), 8), "credit", income * 0.5, "Income", "Payroll deposit");
    } else {
      push(at(y, m, day(1), 8), "credit", income * 0.5, "Income", "Payroll deposit");
    }
    push(at(y, m, day(15), 8), "credit", income * 0.5, "Income", "Payroll deposit");
    if (rand() < 0.25) {
      push(at(y, m, day(Math.ceil(between(5, 25)))), "credit", between(40, income * 0.15), "Transfer", "Transfer received");
    }
    if (rand() < 0.2) {
      push(at(y, m, daysInMonth), "credit", between(1.5, 9), "Interest", "Interest earned");
    }

    // Fixed bills
    push(at(y, m, day(1), 10), "debit", income * between(0.26, 0.32), "Housing", "Rent payment");
    push(at(y, m, day(5)), "debit", income * between(0.025, 0.04), "Housing", "Electric & water utilities");
    push(at(y, m, day(8)), "debit", between(45, 90), "Housing", "Internet & mobile plan");
    push(at(y, m, day(12)), "debit", between(9, 18), "Entertainment", pick(["Netflix", "Spotify"]));

    // Variable spending
    const groceries = 4 + Math.floor(rand() * 3);
    for (let g = 0; g < groceries; g++) {
      push(at(y, m, day(Math.ceil(between(1, daysInMonth)))), "debit", income * between(0.012, 0.03), "Shopping", pick(GROCERY));
    }
    const dining = 3 + Math.floor(rand() * 4);
    for (let g = 0; g < dining; g++) {
      push(at(y, m, day(Math.ceil(between(1, daysInMonth)))), "debit", between(8, 55), "Shopping", pick(DINING));
    }
    const rides = 3 + Math.floor(rand() * 4);
    for (let g = 0; g < rides; g++) {
      push(at(y, m, day(Math.ceil(between(1, daysInMonth)))), "debit", between(12, 70), "Transport", pick(TRANSPORT));
    }
    const shops = 1 + Math.floor(rand() * 3);
    for (let g = 0; g < shops; g++) {
      push(at(y, m, day(Math.ceil(between(1, daysInMonth)))), "debit", income * between(0.015, 0.06), "Shopping", pick(SHOPPING));
    }
    if (rand() < 0.6) {
      push(at(y, m, day(Math.ceil(between(1, daysInMonth)))), "debit", between(15, 80), "Entertainment", pick(ENTERTAINMENT));
    }
    if (rand() < 0.3) {
      push(at(y, m, day(Math.ceil(between(1, daysInMonth)))), "debit", income * between(0.03, 0.08), "Transfer", "Transfer sent");
    }
  }

  raw.sort((a, b) => a.created_at.localeCompare(b.created_at));

  // Enforce a non-negative running balance (opening balance is posted first).
  let balance = opts.openingBalance && opts.openingBalance > 0 ? opts.openingBalance : 0;
  const out: GeneratedTx[] = [];
  for (const tx of raw) {
    if (tx.type === "credit") {
      balance = round2(balance + tx.amount);
      out.push(tx);
    } else if (balance - tx.amount >= 0) {
      balance = round2(balance - tx.amount);
      out.push(tx);
    }
  }
  return out;
}

export function historyStartDate(months: number, now = new Date()): Date {
  const m = Math.min(Math.max(Math.floor(months), 1), 36);
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, now.getUTCDate(), 8, 0, 0)
  );
}
