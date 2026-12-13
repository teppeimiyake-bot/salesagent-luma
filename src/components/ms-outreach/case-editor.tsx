"use client";

import { useRef, useState, useTransition, type FormEvent } from "react";
import { Check, PencilLine } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { formatCaseNumber, todayInJapan, type MsCase } from "@/lib/ms-cases";
import { saveMsCase } from "@/app/(app)/ms-outreach/cases/actions";
import { OfficePicker, StatusButton } from "./case-choices";

const field = "grid min-w-0 content-start gap-1.5 text-xs font-semibold text-zinc-700";
export function CaseEditor({
  row,
  offices,
  kinds,
  nextNumber,
  canEdit,
  close,
  saved,
}: {
  row: MsCase | null;
  offices: string[];
  kinds: string[];
  nextNumber: number;
  canEdit: boolean;
  close: () => void;
  saved: (n: string) => void;
}) {
  const [today] = useState(todayInJapan);
  const [delivery, setDelivery] = useState(row ? (row.delivery ?? "") : today);
  const [kind, setKind] = useState(row?.kind ?? "");
  const [custom, setCustom] = useState(false);
  const [delivered, setDelivered] = useState(row?.delivered ?? false);
  const [invoiced, setInvoiced] = useState(row?.invoiced ?? false);
  const [error, setError] = useState("");
  const [pending, startSave] = useTransition();
  const [officeBusy, setOfficeBusy] = useState(false);
  const submitting = useRef(false);
  const busy = pending || officeBusy;
  const options = [
    ...new Set([
      ...(kinds.length
        ? kinds
        : ["リスト送付案件", "リスト作成案件", "送付案件"]),
      ...(row ? [row.kind] : []),
    ]),
  ];

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!canEdit || submitting.current || officeBusy) return;
    if (!kind.trim()) {
      setError("案件種類を選択または入力してください。");
      return;
    }
    const data = new FormData(event.currentTarget);
    const value = (key: string) => String(data.get(key) ?? "") || null;
    const number = (key: string) =>
      value(key) === null ? null : Number(data.get(key));
    const payload = {
      target: row ? { id: row.id, version: row.version } : null,
      values: {
        number: number("number"),
        kind,
        office: value("office"),
        requested: value("requested"),
        delivery: value("delivery"),
        quantity: number("quantity"),
        sent: number("sent"),
        sheet: value("sheet"),
        delivered,
        invoiced,
        notes: value("notes") ?? "",
      },
    };
    setError("");
    submitting.current = true;
    startSave(async () => {
      try {
        const result = await saveMsCase(payload);
        if ("error" in result) setError(result.error);
        else saved(result.number);
      } catch {
        setError(
          "保存結果を確認できませんでした。一覧を再読み込みしてください。",
        );
      } finally {
        submitting.current = false;
      }
    });
  }

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !submitting.current && !officeBusy) close();
      }}
    >
      <DialogContent
        aria-describedby={undefined}
        className="flex max-h-[92dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0"
      >
        <DialogHeader className="border-b bg-zinc-50 px-5 py-4">
          <DialogTitle>
            {row
              ? formatCaseNumber(row.number) + (canEdit ? " を編集" : " の詳細")
              : "案件を登録"}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={submit} className="flex min-h-0 flex-col">
          <fieldset
            disabled={!canEdit || pending}
            className="grid min-h-0 grid-cols-1 gap-x-4 gap-y-4 overflow-y-auto px-5 py-4 sm:grid-cols-2"
          >
            <label className={field}>
              案件番号
              <span className="flex h-10 items-center rounded-lg border bg-zinc-50 pl-3 font-mono">
                <span className="shrink-0 whitespace-nowrap pr-1.5 text-zinc-500">MS-CASE-</span>
                <Input
                  name="number"
                  aria-label="案件番号の数字"
                  type="number"
                  min={1}
                  max={2147483647}
                  step={1}
                  required
                  defaultValue={row?.number ?? nextNumber}
                  className="h-full min-w-0 flex-1 rounded-l-none border-0 bg-white shadow-none"
                />
              </span>
            </label>
            <div className={field}>
              <span>事業所</span>
              <OfficePicker
                editable={canEdit}
                offices={offices}
                initial={row?.office ?? null}
                onAddingChange={setOfficeBusy}
              />
            </div>
            <div className={field + " sm:col-span-2"}>
              <span>案件種類</span>
              <div
                role="group"
                aria-label="案件種類"
                className="flex flex-wrap gap-1.5"
              >
                {options.map((k) => (
                  <button
                    type="button"
                    key={k}
                    aria-pressed={kind === k && !custom}
                    onClick={() => {
                      setKind(k);
                      setCustom(false);
                    }}
                    className={
                      "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 " +
                      (kind === k && !custom
                        ? "border-teal-700 bg-teal-700 text-white"
                        : "border-zinc-200 bg-white text-zinc-700 hover:bg-teal-50")
                    }
                  >
                    {kind === k && !custom && <Check size={13} />}
                    {k}
                  </button>
                ))}
                {canEdit && (
                  <button
                    type="button"
                    aria-pressed={custom}
                    onClick={() => setCustom(true)}
                    className="inline-flex items-center gap-1 rounded-lg border border-dashed px-2.5 py-1.5"
                  >
                    <PencilLine size={13} />
                    手入力
                  </button>
                )}
              </div>
              {custom && (
                <Input
                  aria-label="案件種類を手入力"
                  required
                  maxLength={2000}
                  value={kind}
                  onChange={(e) => setKind(e.target.value)}
                />
              )}
            </div>
            <label className={field}>
              依頼日
              <Input
                type="date"
                name="requested"
                defaultValue={row ? (row.requested ?? "") : today}
              />
            </label>
            <label className={field}>
              納品日
              <Input
                type="date"
                name="delivery"
                aria-label="納品日"
                value={delivery}
                onChange={(e) => setDelivery(e.target.value)}
              />
              {delivery && <span className="text-xs font-normal text-zinc-500">納品月　{delivery.slice(0, 4)}年{Number(delivery.slice(5, 7))}月</span>}
            </label>
            <label className={field}>
              件数
              <Input
                type="number"
                min={0}
                max={2147483647}
                step={1}
                name="quantity"
                defaultValue={row?.quantity ?? ""}
              />
            </label>
            <label className={field}>
              送付実績数
              <Input
                type="number"
                min={0}
                max={2147483647}
                step={1}
                name="sent"
                defaultValue={row?.sent ?? ""}
              />
            </label>
            <div className="grid grid-cols-2 gap-3 rounded-xl border border-zinc-200 bg-zinc-50 p-3 sm:col-span-2">
              <div className="space-y-1.5">
                <p className="text-xs font-semibold">納品状況</p>
                <StatusButton
                  field="delivered"
                  active={delivered}
                  label="納品状況を切り替え"
                  onClick={() => {
                    if (!delivered && !delivery) setDelivery(todayInJapan());
                    setDelivered(!delivered);
                  }}
                />
              </div>
              <div className="space-y-1.5">
                <p className="text-xs font-semibold">請求書チェック</p>
                <StatusButton
                  field="invoiced"
                  active={invoiced}
                  label="請求書チェックを切り替え"
                  onClick={() => setInvoiced(!invoiced)}
                />
              </div>
            </div>
            <label className={field + " sm:col-span-2"}>
              シートURL
              <Input
                name="sheet"
                type="url"
                maxLength={2000}
                defaultValue={row?.sheet ?? ""}
              />
            </label>
            <label className={field + " sm:col-span-2"}>
              備考欄
              <Textarea
                name="notes"
                rows={2}
                maxLength={2000}
                defaultValue={row?.notes}
              />
            </label>
          </fieldset>
          <div className="flex flex-wrap items-center justify-end gap-2 border-t bg-white px-5 py-3">
            {error && (
              <p role="alert" className="w-full text-sm text-rose-800">
                {error}
              </p>
            )}
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={close}
            >
              閉じる
            </Button>
            {canEdit && (
              <Button
                type="submit"
                disabled={busy}
                className="bg-teal-800 hover:bg-teal-900"
              >
                {pending ? "保存中…" : "保存"}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
