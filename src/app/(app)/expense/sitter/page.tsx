"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useApp } from "@/components/AppProvider";
import { SitterBox } from "@/components/SitterBox";
import { Button, Card, Empty, PageTitle, SectionTitle, Spinner } from "@/components/ui";
import { fmtDate, fmtMoney } from "@/lib/format";
import { supabase } from "@/lib/supabase/client";
import type { Expense } from "@/lib/types";

const PAYMENTS_SHOWN = 12;

/** The family's dog sitter account: what is owed now, the unpaid visits, and past payments. */
export default function SitterPage() {
  const { pets, sitter, selectPet } = useApp();
  const [paid, setPaid] = useState<Expense[] | null>(null);

  // Reload whenever the unpaid list changes (a new visit, a payment, an edit).
  useEffect(() => {
    let alive = true;
    (async () => {
      const { data } = await supabase()
        .from("expenses")
        .select("*")
        .eq("category", "dogsitter")
        .not("paid_on", "is", null)
        .order("paid_on", { ascending: false })
        .order("date", { ascending: false })
        .limit(500);
      if (alive) setPaid((data as Expense[] | null) ?? []);
    })();
    return () => {
      alive = false;
    };
  }, [sitter]);

  const payments = useMemo(() => {
    const byDay = new Map<string, Expense[]>();
    for (const e of paid ?? []) byDay.set(e.paid_on!, [...(byDay.get(e.paid_on!) ?? []), e]);
    return [...byDay].map(([day, visits]) => ({ day, visits, total: visits.reduce((s, e) => s + Number(e.amount), 0) }));
  }, [paid]);

  const dogName = (id: string) => (pets.length > 1 ? pets.find((p) => p.id === id)?.name : null);
  const visit = (e: Expense) => (
    // A visit belongs to one dog: switch to that dog so its edit form finds it.
    <Link key={e.id} href={`/expense?id=${e.id}`} onClick={() => selectPet(e.pet_id)} className="flex justify-between gap-2 rounded-lg px-2 py-2 text-sm active:bg-black/5">
      <span className="min-w-0">
        {fmtDate(e.date)}
        {dogName(e.pet_id) && <span className="text-muted"> · {dogName(e.pet_id)}</span>}
        {e.note && <span className="text-muted"> · {e.note}</span>}
      </span>
      <span className="shrink-0 font-medium">{fmtMoney(e.amount)}</span>
    </Link>
  );

  return (
    <div>
      <PageTitle
        action={
          <Button href="/expense?category=dogsitter" variant="secondary" className="text-sm">
            <Plus size={16} />
            ביקור
          </Button>
        }
      >
        דוגיסיטר
      </PageTitle>
      <SitterBox />

      <SectionTitle>ביקורים שלא שולמו</SectionTitle>
      {sitter.length === 0 ? (
        <Card className="text-center text-sm text-muted">אין ביקורים שמחכים לתשלום</Card>
      ) : (
        <Card className="!p-2">
          {[...sitter].reverse().map((e) => visit(e))}
        </Card>
      )}

      <SectionTitle>תשלומים</SectionTitle>
      {!paid ? (
        <Spinner />
      ) : payments.length === 0 ? (
        <Empty>עוד לא נרשם תשלום</Empty>
      ) : (
        <div className="space-y-2">
          {payments.slice(0, PAYMENTS_SHOWN).map((p) => (
            <Card key={p.day} className="!p-2">
              <div className="flex justify-between px-2 py-1 font-semibold">
                <span>שולם {fmtDate(p.day)}</span>
                <span>{fmtMoney(p.total)}</span>
              </div>
              {p.visits.map((e) => visit(e))}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
