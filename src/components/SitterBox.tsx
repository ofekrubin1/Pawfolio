"use client";

import { useState } from "react";
import Link from "next/link";
import { useApp } from "./AppProvider";
import { Button, Card, ErrorText, Field, Input, Sheet } from "./ui";
import { sitterBalance } from "@/lib/logic";
import { fmtMoney, num, todayISO } from "@/lib/format";
import { s } from "@/lib/db";
import { supabase } from "@/lib/supabase/client";

/** The family's running balance with the dog sitter: how much is owed, paying it, and its settings. */
/**
 * `link`: also show a link to the full dog sitter page (all visits and payments).
 * `onPrice`: called with the new price after the settings are saved.
 */
export function SitterBox({ link, onPrice }: { link?: boolean; onPrice?: (price: number | null) => void }) {
  const { household, sitter, refresh } = useApp();
  const b = sitterBalance(sitter, household);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(false);

  const pay = async () => {
    if (!confirm(`לסמן ${fmtMoney(b.total)} כשולם לדוגיסיטר?`)) return;
    setBusy(true);
    setError("");
    // Only the visits shown here: a visit someone adds meanwhile stays open for the next payment.
    const { error } = await supabase()
      .from("expenses")
      .update({ paid_on: todayISO() })
      .in("id", sitter.map((e) => e.id))
      .is("paid_on", null);
    if (error) setError(error.message);
    await refresh();
    setBusy(false);
  };

  return (
    <Card className={b.due ? "ring-2 ring-danger/40" : ""}>
      <div className="flex items-center justify-between gap-2">
        <span className="font-bold">קופת דוגיסיטר</span>
        <button type="button" onClick={() => setEditing(true)} className="text-sm font-medium text-brand">
          הגדרות
        </button>
      </div>
      <p className="mt-1 text-sm">
        <span className="text-lg font-bold">{fmtMoney(b.total)}</span>
        {b.payAt && <span className="text-muted"> מתוך {fmtMoney(b.payAt)}</span>}
        <span className="text-muted"> · {b.count === 1 ? "ביקור אחד" : `${b.count} ביקורים`} שלא שולמו</span>
      </p>
      {b.payAt && (
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-line" aria-hidden>
          <div className={b.due ? "h-full bg-danger" : "h-full bg-brand"} style={{ width: `${Math.min(100, (b.total / b.payAt) * 100)}%` }} />
        </div>
      )}
      {b.due && <p className="mt-2 text-sm font-semibold text-danger">הגיע הזמן לשלם לדוגיסיטר</p>}
      <p className="mt-2 text-xs text-muted">
        {household.sitter_price ? `${fmtMoney(household.sitter_price)} לביקור` : "לא הוגדר מחיר לביקור"}
        {" · "}
        {b.payAt ? `משלמים כשמגיעים ל-${fmtMoney(b.payAt)}` : "לא הוגדר סכום לתשלום"}
      </p>
      {link && (
        <Link href="/expense/sitter" className="mt-2 inline-block text-sm font-medium text-brand">
          כל הביקורים והתשלומים
        </Link>
      )}
      <ErrorText>{error}</ErrorText>
      {b.count > 0 && (
        <Button onClick={pay} disabled={busy} variant={b.due ? "primary" : "secondary"} className="mt-3 w-full">
          שולם {fmtMoney(b.total)}
        </Button>
      )}
      <Sheet open={editing} onClose={() => setEditing(false)} title="הגדרות דוגיסיטר">
        <SitterSettings
          onDone={(price) => {
            setEditing(false);
            onPrice?.(price);
          }}
        />
      </Sheet>
    </Card>
  );
}

function SitterSettings({ onDone }: { onDone: (price: number | null) => void }) {
  const { household, refreshFamily } = useApp();
  const [price, setPrice] = useState(s(household.sitter_price));
  const [payAt, setPayAt] = useState(s(household.sitter_pay_at));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const save = async () => {
    const p = num(price);
    const a = num(payAt);
    if ((price.trim() && (p === null || p <= 0)) || (payAt.trim() && (a === null || a <= 0))) return setError("הסכומים צריכים להיות גדולים מ-0");
    setBusy(true);
    const { error } = await supabase().rpc("set_sitter_settings", { p_price: p, p_pay_at: a });
    if (error) {
      setError(error.message);
      setBusy(false);
      return;
    }
    await refreshFamily();
    onDone(p);
  };

  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">ההגדרות משותפות לכל המשפחה.</p>
      <Field label="מחיר לביקור (₪)" hint="ממלא מראש את הסכום בכל ביקור חדש. אפשר לשנות אותו בביקור מסוים.">
        <Input type="number" value={price} onChange={(e) => setPrice(e.target.value)} />
      </Field>
      <Field label="משלמים כשמגיעים ל- (₪)" hint="כשהקופה מגיעה לסכום הזה תופיע תזכורת במסך הבית">
        <Input type="number" value={payAt} onChange={(e) => setPayAt(e.target.value)} />
      </Field>
      <ErrorText>{error}</ErrorText>
      <Button onClick={save} disabled={busy} className="w-full">
        שמירה
      </Button>
    </div>
  );
}
