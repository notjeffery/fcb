"use client";

export const dynamic = "force-dynamic";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";

// ---------------------------------------------------------------------------
// First City Bank — Full transaction history
// Loads every transaction for the signed-in user's account (in pages of
// 1000, so long histories are never cut off), grouped by month, with a
// search box and All / Money in / Money out filter.
// NOTE: never put quote characters (single or double) inside the <style>
// block below — React escapes them on the server and causes a hydration error.
// ---------------------------------------------------------------------------

type Tx = {
  id: string;
  description: string;
  category: string;
  amount: number;
  type: "credit" | "debit";
  created_at: string;
};

function formatCurrency(n: number) {
  return `$${Math.abs(n).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

export default function TransactionsPage() {
  const router = useRouter();
  const supabase = createClient();

  const [txs, setTxs] = useState<Tx[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading");
  const [filter, setFilter] = useState<"all" | "in" | "out">("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    async function load() {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        router.push("/");
        return;
      }
      const { data: acct } = await supabase.from("accounts").select("id").eq("user_id", user.id).single();
      if (!acct) {
        setStatus("error");
        return;
      }

      const all: Tx[] = [];
      const PAGE = 1000;
      for (let from = 0; ; from += PAGE) {
        const { data, error } = await supabase
          .from("transactions")
          .select("id, description, category, amount, type, created_at")
          .eq("account_id", acct.id)
          .order("created_at", { ascending: false })
          .range(from, from + PAGE - 1);
        if (error) {
          setStatus("error");
          return;
        }
        all.push(...((data ?? []) as Tx[]));
        if (!data || data.length < PAGE) break;
      }
      setTxs(all);
      setStatus("ready");
    }
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const groups = useMemo(() => {
    const q = query.trim().toLowerCase();
    const visible = txs.filter((t) => {
      if (filter === "in" && t.type !== "credit") return false;
      if (filter === "out" && t.type !== "debit") return false;
      if (q && !`${t.description} ${t.category}`.toLowerCase().includes(q)) return false;
      return true;
    });
    const map = new Map<string, Tx[]>();
    for (const t of visible) {
      const d = new Date(t.created_at);
      const key = d.toLocaleDateString(undefined, { month: "long", year: "numeric" });
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(t);
    }
    return { entries: Array.from(map.entries()), count: visible.length };
  }, [txs, filter, query]);

  return (
    <main className="txp">
      <style>{`
        .txp { max-width: 420px; margin: 0 auto; min-height: 100vh; padding: 24px 20px 60px; }
        .txp__top { display: flex; align-items: center; gap: 12px; margin-bottom: 18px; }
        .txp__back {
          width: 36px; height: 36px; border-radius: 50%;
          background: var(--panel); border: 1px solid var(--panel-line);
          color: var(--parchment); cursor: pointer; font-size: 16px;
        }
        .txp__title { font-size: 20px; }
        .txp__search {
          width: 100%; padding: 12px 14px; margin-bottom: 12px;
          background: var(--panel); border: 1px solid var(--panel-line);
          border-radius: 10px; color: var(--parchment); font-size: 14px;
        }
        .txp__search:focus { outline: none; border-color: var(--brass); }
        .txp__chips { display: flex; gap: 8px; margin-bottom: 18px; }
        .txp__chip {
          padding: 8px 14px; border-radius: 999px; font-size: 13px; cursor: pointer;
          background: var(--panel); border: 1px solid var(--panel-line); color: var(--parchment-dim);
        }
        .txp__chip.is-active { background: var(--brass); border-color: var(--brass); color: var(--ink); font-weight: 600; }
        .txp__month {
          font-size: 12px; letter-spacing: 0.04em; text-transform: uppercase;
          color: var(--parchment-dim); margin: 22px 0 6px;
        }
        .txp__row {
          display: flex; align-items: center; gap: 12px; padding: 12px 0;
          border-bottom: 1px solid var(--panel-line);
        }
        .txp__body { flex: 1; min-width: 0; }
        .txp__label { font-size: 14px; }
        .txp__meta { font-size: 12px; color: var(--parchment-dim); }
        .txp__amt { font-family: IBM Plex Mono, monospace; font-size: 14px; white-space: nowrap; }
        .txp__amt.is-credit { color: var(--credit); }
        .txp__count { font-size: 12px; color: var(--parchment-dim); margin-bottom: 4px; }
      `}</style>

      <div className="txp__top">
        <button className="txp__back" onClick={() => router.push("/dashboard")} aria-label="Back">
          ←
        </button>
        <div className="txp__title display">Transaction history</div>
      </div>

      {status === "loading" && <p>Loading your transactions…</p>}
      {status === "error" && <p>Couldn&apos;t load your transactions. Please try again.</p>}

      {status === "ready" && (
        <>
          <input
            className="txp__search"
            type="search"
            placeholder="Search by name or category"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          <div className="txp__chips">
            {([
              ["all", "All"],
              ["in", "Money in"],
              ["out", "Money out"],
            ] as const).map(([key, label]) => (
              <button
                key={key}
                className={filter === key ? "txp__chip is-active" : "txp__chip"}
                onClick={() => setFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <div className="txp__count">
            {groups.count} of {txs.length} transactions
          </div>

          {groups.entries.length === 0 && (
            <p style={{ color: "var(--parchment-dim)", fontSize: 14 }}>No transactions match.</p>
          )}

          {groups.entries.map(([month, rows]) => (
            <section key={month}>
              <div className="txp__month">{month}</div>
              {rows.map((t) => (
                <div className="txp__row" key={t.id}>
                  <div className="txp__body">
                    <div className="txp__label">{t.description}</div>
                    <div className="txp__meta">
                      {t.category} ·{" "}
                      {new Date(t.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                    </div>
                  </div>
                  <div className={`txp__amt ${t.type === "credit" ? "is-credit" : ""}`}>
                    {t.type === "credit" ? "+" : "-"}
                    {formatCurrency(t.amount)}
                  </div>
                </div>
              ))}
            </section>
          ))}
        </>
      )}
    </main>
  );
}