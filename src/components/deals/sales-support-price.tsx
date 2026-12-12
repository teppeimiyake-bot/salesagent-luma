"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { formatJPY } from "@/lib/utils";
import { addMonths, yearMonthToPeriod } from "@/lib/revenue-recognition";
import { monthlyContractSchema, type MonthlyContract, type SalesPrice } from "@/lib/sales-support-pricing";

type Draft = { enabled: boolean; rate: string; months: string; start: string };
export const newMonthlyDraft: Draft = { enabled: true, rate: "", months: "", start: "" };

export function readMonthlyDraft(draft: Draft): MonthlyContract | null {
  if (!/^\d+(\.\d{1,4})?$/.test(draft.rate) || !/^\d+$/.test(draft.months) || !/^\d{4}-\d{2}$/.test(draft.start)) return null;
  const [whole, fraction = ""] = draft.rate.split(".");
  const parsed = monthlyContractSchema.safeParse({
    monthlyFee: Number(whole + fraction.padEnd(4, "0")),
    contractMonths: Number(draft.months),
    contractStartMonth: Number(draft.start.replace("-", "")),
  });
  return parsed.success ? parsed.data : null;
}

export function SalesSupportFields({ draft, onChange, fixed, onFixed }: {
  draft: Draft; onChange: (d: Draft) => void; fixed: string; onFixed: (value: string) => void;
}) {
  const terms = readMonthlyDraft(draft);
  return <div className="space-y-2 text-left text-xs">
    <label className="flex items-center gap-1.5"><input type="checkbox" checked={draft.enabled}
      onChange={e => onChange({ ...draft, enabled: e.target.checked })} />月額契約</label>
    {draft.enabled ? <>
      <label className="block">月額（万円）<Input type="number" min="0" step="0.0001" value={draft.rate}
        onChange={e => onChange({ ...draft, rate: e.target.value })} /></label>
      <label className="block">契約月数<Input type="number" min="1" step="1" value={draft.months}
        onChange={e => onChange({ ...draft, months: e.target.value })} /></label>
      <label className="block">売上開始月<Input type="month" value={draft.start}
        onChange={e => onChange({ ...draft, start: e.target.value })} /></label>
      {terms && <p aria-live="polite">契約総額 {formatJPY(terms.monthlyFee * terms.contractMonths)}<br />
        終了月 {yearMonthToPeriod(addMonths(terms.contractStartMonth, terms.contractMonths - 1))}</p>}
    </> : <label>契約総額（円）<Input type="number" min="0" step="1" value={fixed} onChange={e => onFixed(e.target.value)} /></label>}
  </div>;
}

export function SalesSupportPrice({ price, productId, tenantId, editable, onSaved }: {
  price: SalesPrice; productId: string; tenantId: string; editable: boolean; onSaved: (price: SalesPrice) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(newMonthlyDraft);
  const [fixed, setFixed] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const monthlyContract = draft.enabled ? readMonthlyDraft(draft) : null;
  const amount = fixed === "" ? null : Number(fixed);
  const valid = draft.enabled ? !!monthlyContract : amount === null || (Number.isInteger(amount) && amount >= 0 && amount <= 2147483647);
  async function save() {
    if (!valid || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(`/api/deal-products/${productId}/sales-price`, {
        method: "PATCH", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tenantId, monthlyContract, amount: monthlyContract ? monthlyContract.monthlyFee * monthlyContract.contractMonths : amount }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "保存に失敗しました");
      onSaved(data.price);
      setEditing(false);
    } catch (e) { setError(e instanceof Error ? e.message : "保存に失敗しました"); }
    finally { setSaving(false); }
  }
  if (!editing || !editable) return <div className="space-y-1 text-xs tabular-nums">
    <div>{formatJPY(price.amount)}</div>
    {price.monthlyFee != null && price.contractMonths != null && price.contractStartMonth != null && <>
      <div>{price.monthlyFee / 10000}万円 × {price.contractMonths}か月</div>
      <div>{yearMonthToPeriod(price.contractStartMonth)} ～ {yearMonthToPeriod(addMonths(price.contractStartMonth, price.contractMonths - 1))}</div>
    </>}
    {editable && <Button type="button" variant="outline" size="sm" onClick={() => {
      setDraft({ enabled: price.monthlyFee != null || price.amount == null, months: String(price.contractMonths ?? ""),
        rate: price.monthlyFee == null ? "" : String(price.monthlyFee / 10000),
        start: price.contractStartMonth ? yearMonthToPeriod(price.contractStartMonth) : "" });
      setFixed(String(price.amount ?? "")); setError(""); setEditing(true);
    }}>契約金額を編集</Button>}
  </div>;
  return <fieldset disabled={saving} className="space-y-2">
    <SalesSupportFields draft={draft} onChange={setDraft} fixed={fixed} onFixed={setFixed} />
    {error && <p role="alert" className="text-xs text-red-600">{error}</p>}
    <Button type="button" size="sm" disabled={!valid} onClick={save}>保存</Button>
    <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(false)}>取消</Button>
  </fieldset>;
}
