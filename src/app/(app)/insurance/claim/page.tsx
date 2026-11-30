"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useApp } from "@/components/AppProvider";
import { AttachmentList, useAttachments } from "@/components/Attachments";
import { FormPage } from "@/components/FormPage";
import { Button, Chips, ErrorText, Field, FormActions, Input, PageTitle, Select, Textarea } from "@/components/ui";
import { CLAIM_STATUSES, OPEN_CLAIM_STATUSES } from "@/lib/constants";
import { fmtDate, fmtMoney, num, str, todayISO } from "@/lib/format";
import { activePolicy, policyOn } from "@/lib/logic";
import { deleteRow, s, saveRow, useForm } from "@/lib/db";
import { deleteAttachmentsOf } from "@/lib/storage";
import type { ClaimStatus } from "@/lib/types";

/** Value of the "add a new visit" option in the visit list. */
const NEW_VISIT = "new";

export default function ClaimPage() {
  return <FormPage Form={ClaimForm} />;
}

function ClaimForm() {
  const router = useRouter();
  const params = useSearchParams();
  const id = params.get("id");
  const { pet, data, refresh } = useApp();
  const existing = id ? data.claims.find((c) => c.id === id) : null;
  const visitParam = params.get("visit");
  const visit = data.visits.find((v) => v.id === (existing?.vet_visit_id ?? visitParam));
  // A new claim gets the policy that covered its date (none, for a date before any policy in the app).
  const policyFor = (date: string) => (date ? policyOn(data.policies, date) : activePolicy(data.policies))?.id ?? "";

  const f = useForm({
    policy_id: existing ? s(existing.policy_id) : policyFor(visit?.date ?? ""),
    vet_visit_id: existing?.vet_visit_id ?? visitParam ?? "",
    amount_claimed: s(existing?.amount_claimed ?? visit?.cost),
    submitted_on: existing ? s(existing.submitted_on) : todayISO(),
    status: existing?.status ?? "in_review",
    amount_paid: s(existing?.amount_paid),
    paid_on: s(existing?.paid_on),
    rejection_reason: s(existing?.rejection_reason),
    notes: s(existing?.notes),
    // Only used when adding a new visit from here
    visit_date: "",
    visit_reason: "",
    visit_cost: "",
  });
  const [policyPicked, setPolicyPicked] = useState(!!existing);
  const [datePicked, setDatePicked] = useState(!!existing);
  const att = useAttachments("claim", id, "מסמכים נוספים");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (id && !existing) return <p className="text-muted">התביעה לא נמצאה</p>;

  const linkedVisit = data.visits.find((v) => v.id === f.values.vet_visit_id);
  const newVisit = f.values.vet_visit_id === NEW_VISIT;
  const status = f.values.status as ClaimStatus;
  const showResult = ["approved", "partial"].includes(status);

  /** The treatment date decides which policy covers the claim; without a visit, the submission date. */
  const suggestPolicy = (visitDate: string | undefined, submittedOn: string) => {
    if (!policyPicked) f.set("policy_id", policyFor(visitDate || submittedOn));
  };
  const setSubmitted = (date: string) => {
    f.set("submitted_on", date);
    suggestPolicy(newVisit ? f.values.visit_date : linkedVisit?.date, date);
  };

  const setStatus = (st: ClaimStatus) => {
    f.set("status", st);
    // A new claim is submitted today by default. But one that already has an answer is usually
    // an old claim, so its dates are left for the user to fill in.
    if (!datePicked) setSubmitted(st === "in_review" ? todayISO() : "");
    if (existing && st === "approved" && !f.values.paid_on) f.set("paid_on", todayISO());
    if (st === "approved" && !f.values.amount_paid) f.set("amount_paid", f.values.amount_claimed);
  };

  const save = async () => {
    const amountPaid = showResult ? num(f.values.amount_paid) : null;
    if (num(f.values.amount_claimed) === null) return setError("צריך סכום שנתבע");
    if (newVisit && !f.values.visit_date) return setError("צריך תאריך ביקור");
    if (!f.values.submitted_on) return setError("צריך תאריך הגשה");
    // "Approved" means the money arrived. Refunds are counted by amount and payment date, so both are needed.
    if (status === "approved" && amountPaid === null) return setError("צריך סכום שהתקבל");
    if ((status === "approved" || amountPaid) && !f.values.paid_on) return setError("צריך תאריך תשלום");
    setBusy(true);
    setError("");
    try {
      let visitId = f.values.vet_visit_id || null;
      if (newVisit) {
        visitId = await saveRow("vet_visits", null, {
          pet_id: pet!.id,
          date: f.values.visit_date,
          reason: f.values.visit_reason.trim(),
          cost: num(f.values.visit_cost),
        });
        f.set("vet_visit_id", visitId); // if saving the claim fails, a retry must not add the visit again
      }
      const newId = await saveRow("insurance_claims", id, {
        pet_id: pet!.id,
        policy_id: f.values.policy_id || null,
        vet_visit_id: visitId,
        amount_claimed: num(f.values.amount_claimed) ?? 0,
        submitted_on: f.values.submitted_on || null,
        status,
        amount_paid: amountPaid,
        paid_on: showResult ? f.values.paid_on || null : null,
        rejection_reason: str(f.values.rejection_reason),
        notes: str(f.values.notes),
      });
      await att.save(newId);
      await refresh();
      router.replace("/insurance");
    } catch (e) {
      setError((e as Error).message);
      if (newVisit) await refresh(); // show the visit if it was already added
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!id || !confirm("למחוק את התביעה?")) return;
    await deleteAttachmentsOf("claim", id);
    await deleteRow("insurance_claims", id);
    await refresh();
    router.replace("/insurance");
  };

  return (
    <div>
      <PageTitle>{existing ? "תביעה" : "תביעה חדשה"}</PageTitle>
      <div className="space-y-4">
        <Field label="סטטוס" group>
          <Chips<ClaimStatus>
            value={status}
            onChange={setStatus}
            options={(Object.keys(CLAIM_STATUSES) as ClaimStatus[]).map((k) => ({ value: k, label: CLAIM_STATUSES[k] }))}
          />
          <p className="mt-1.5 text-xs text-muted">
            {OPEN_CLAIM_STATUSES.includes(status)
              ? "התביעה פתוחה. כדי לסגור אותה בחרו: אושרה חלקית, נדחתה או אושרה."
              : "התביעה סגורה."}
          </p>
        </Field>

        <Field label="ביקור וטרינר (לא חובה)" hint="אפשר לבחור ביקור שכבר הוזן, או להוסיף ביקור חדש מכאן">
          <Select
            value={f.values.vet_visit_id}
            onChange={(e) => {
              f.set("vet_visit_id", e.target.value);
              const v = data.visits.find((x) => x.id === e.target.value);
              if (v?.cost && !f.values.amount_claimed) f.set("amount_claimed", String(v.cost));
              suggestPolicy(e.target.value === NEW_VISIT ? f.values.visit_date : v?.date, f.values.submitted_on);
            }}
          >
            <option value="">ללא</option>
            <option value={NEW_VISIT}>+ הוספת ביקור חדש</option>
            {data.visits.map((v) => (
              <option key={v.id} value={v.id}>
                {fmtDate(v.date)} · {v.reason || v.clinic || "ביקור"} {v.cost ? `· ${fmtMoney(v.cost)}` : ""}
              </option>
            ))}
          </Select>
        </Field>
        {newVisit && (
          <div className="space-y-3 rounded-2xl bg-brand/5 p-3">
            <div className="grid grid-cols-2 gap-3">
              <Field label="תאריך הביקור" required>
                <Input
                  type="date"
                  value={f.values.visit_date}
                  onChange={(e) => {
                    f.set("visit_date", e.target.value);
                    suggestPolicy(e.target.value, f.values.submitted_on);
                  }}
                />
              </Field>
              <Field label="עלות הביקור (₪)">
                <Input type="number" {...f.bind("visit_cost")} />
              </Field>
            </div>
            <Field label="סיבת הביקור">
              <Input {...f.bind("visit_reason")} placeholder="למשל: צליעה, בדיקה שנתית" />
            </Field>
            <p className="text-xs text-muted">הביקור יישמר גם במסך הבריאות, והעלות תיכלל בעלויות.</p>
          </div>
        )}
        {linkedVisit && <AttachmentList entityType="vet_visit" entityId={linkedVisit.id} />}

        <div className="grid grid-cols-2 gap-3">
          <Field label="סכום שנתבע (₪)" required>
            <Input type="number" {...f.bind("amount_claimed")} />
          </Field>
          <Field label="תאריך הגשה" required>
            <Input
              type="date"
              value={f.values.submitted_on}
              onChange={(e) => {
                setDatePicked(true);
                setSubmitted(e.target.value);
              }}
            />
          </Field>
        </div>

        {showResult && (
          <div className="grid grid-cols-2 gap-3">
            <Field label="סכום שהתקבל (₪)" required={status === "approved"}>
              <Input type="number" {...f.bind("amount_paid")} />
            </Field>
            <Field label="תאריך תשלום" required={status === "approved"}>
              <Input type="date" {...f.bind("paid_on")} />
            </Field>
          </div>
        )}
        {(status === "rejected" || status === "partial") && (
          <Field label={status === "rejected" ? "סיבת דחייה" : "מה לא אושר"}>
            <Textarea {...f.bind("rejection_reason")} />
          </Field>
        )}

        {data.policies.length > 0 && (
          <Field label="פוליסה (לא חובה)" hint="נבחרת לפי תאריך הטיפול או ההגשה. לתביעה ישנה אפשר לבחור ללא פוליסה">
            <Select
              value={f.values.policy_id}
              onChange={(e) => {
                f.set("policy_id", e.target.value);
                setPolicyPicked(true);
              }}
            >
              <option value="">ללא פוליסה</option>
              {data.policies.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.company} · {fmtDate(p.start_date)}
                </option>
              ))}
            </Select>
          </Field>
        )}
        <Field label="הערות">
          <Textarea {...f.bind("notes")} />
        </Field>
        {att.ui}
        <ErrorText>{error}</ErrorText>
      </div>
      <FormActions>
        <Button onClick={save} disabled={busy} className="flex-1">
          שמירה
        </Button>
        {existing && (
          <Button variant="danger" onClick={remove}>
            מחיקה
          </Button>
        )}
      </FormActions>
    </div>
  );
}
