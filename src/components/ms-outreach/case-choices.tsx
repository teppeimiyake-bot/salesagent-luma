"use client";

import { useId, useState, useTransition } from "react";
import { Check, ChevronDown, Circle, Plus, Search } from "lucide-react";
import { addMsCaseOffice } from "@/app/(app)/ms-outreach/cases/actions";
import { normalizeOffice } from "@/lib/ms-cases";
import { Input } from "@/components/ui/input";

const palettes = [
  "bg-sky-50 text-sky-800 border-sky-200",
  "bg-violet-50 text-violet-800 border-violet-200",
  "bg-teal-50 text-teal-800 border-teal-200",
  "bg-rose-50 text-rose-800 border-rose-200",
  "bg-amber-50 text-amber-900 border-amber-200",
  "bg-indigo-50 text-indigo-800 border-indigo-200",
  "bg-lime-50 text-lime-900 border-lime-200",
  "bg-fuchsia-50 text-fuchsia-800 border-fuchsia-200",
];
export function officeColor(name: string) {
  let hash = 0;
  for (const char of name)
    hash = (Math.imul(hash, 31) + char.charCodeAt(0)) >>> 0;
  return palettes[hash % palettes.length];
}
export function OfficeChip({ name }: { name: string }) {
  return (
    <span
      className={
        "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 text-xs font-medium " +
        officeColor(name)
      }
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current" />
      {name}
    </span>
  );
}

export function OfficePicker({
  offices,
  initial,
  editable = false,
  all = false,
  onAddingChange,
}: {
  offices: string[];
  initial: string | null;
  editable?: boolean;
  all?: boolean;
  onAddingChange?: (busy: boolean) => void;
}) {
  const panel = useId();
  const [name, setName] = useState(initial ?? "");
  const [expanded, setExpanded] = useState(false);
  const [query, setQuery] = useState("");
  const [extra, setExtra] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [adding, startAdd] = useTransition();
  const choices = [...new Set([...offices, ...extra])];
  const cleaned = normalizeOffice(query);
  const visible = choices.filter((o) =>
    o.toLocaleLowerCase().includes(cleaned.toLocaleLowerCase()),
  );
  const empty = all ? "すべての事業所" : "未選択";
  function select(value: string) {
    setName(value);
    setQuery("");
    setExpanded(false);
    setError("");
  }
  function add() {
    if (!cleaned || adding) return;
    onAddingChange?.(true);
    startAdd(async () => {
      try {
        const result = await addMsCaseOffice(cleaned);
        if ("error" in result) return setError(result.error);
        setExtra((previous) => [...previous, result.name]);
        select(result.name);
      } catch {
        setError("事業所を追加できませんでした。");
      } finally {
        onAddingChange?.(false);
      }
    });
  }
  return (
    <div className="relative min-w-0">
      <input type="hidden" name="office" value={name} />
      <button
        type="button"
        aria-label={"事業所を選択：" + (name || empty)}
        aria-expanded={expanded}
        aria-controls={panel}
        onClick={() => setExpanded(!expanded)}
        className="flex h-10 w-full items-center justify-between gap-2 rounded-lg border border-zinc-300 bg-white px-2.5 text-sm shadow-sm hover:border-zinc-500"
      >
        {name ? (
          <OfficeChip name={name} />
        ) : (
          <span className="text-zinc-600">{empty}</span>
        )}
        <ChevronDown size={15} />
      </button>
      {expanded && (
        <div
          id={panel}
          className={
            (all ? "absolute z-20 w-80 max-w-[85vw] shadow-lg " : "") +
            "mt-2 rounded-xl border border-zinc-200 bg-white p-3"
          }
        >
          <div className="relative">
            <Search
              size={15}
              className="absolute left-2.5 top-2.5 text-zinc-400"
            />
            <Input
              aria-label={editable ? "事業所を検索・追加" : "事業所を検索"}
              value={query}
              maxLength={100}
              onChange={(e) => {
                setQuery(e.target.value);
                setError("");
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.preventDefault();
                if (e.key === "Escape") {
                  e.stopPropagation();
                  setExpanded(false);
                }
              }}
              placeholder={
                editable ? "事業所名を検索・新規入力" : "事業所名を検索"
              }
              className="pl-8"
            />
          </div>
          <div className="mt-2 flex max-h-40 flex-wrap gap-1.5 overflow-y-auto p-1">
            {!query && (
              <button
                type="button"
                onClick={() => select("")}
                className="rounded-md border px-2 py-1 text-xs"
              >
                {empty}
              </button>
            )}
            {visible.map((o) => (
              <button
                type="button"
                key={o}
                aria-pressed={name === o}
                onClick={() => select(o)}
                className={
                  "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs font-medium hover:brightness-95 " +
                  officeColor(o) +
                  (name === o ? " ring-2 ring-zinc-700" : "")
                }
              >
                {name === o && <Check size={12} />}
                {o}
              </button>
            ))}
            {!visible.length && (
              <span className="p-1 text-xs text-zinc-500">
                該当する事業所がありません
              </span>
            )}
          </div>
          {editable && cleaned && !choices.includes(cleaned) && (
            <button
              type="button"
              disabled={adding}
              onClick={add}
              className="mt-2 flex items-center gap-1.5 rounded-lg bg-zinc-900 px-3 py-2 text-xs font-medium text-white"
            >
              <Plus size={14} />
              {adding ? "追加中…" : "「" + cleaned + "」を追加"}
            </button>
          )}
          {error && (
            <p role="alert" className="mt-2 text-xs text-red-700">
              {error}
            </p>
          )}
        </div>
      )}
    </div>
  );
}

export function StatusButton({
  field,
  active,
  onClick,
  disabled,
  label,
}: {
  field: "delivered" | "invoiced";
  active: boolean;
  onClick?: () => void;
  disabled?: boolean;
  label?: string;
}) {
  const delivery = field === "delivered";
  const text = delivery
    ? active
      ? "納品済み"
      : "未納品"
    : active
      ? "確認済み"
      : "未確認";
  const color = active
    ? delivery
      ? "bg-emerald-100 border-emerald-300 text-emerald-900"
      : "bg-blue-100 border-blue-300 text-blue-900"
    : delivery
      ? "bg-amber-50 border-amber-300 text-amber-900"
      : "bg-rose-50 border-rose-200 text-rose-800";
  const Icon = active ? Check : Circle;
  const classes =
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-1.5 text-xs font-semibold " +
    color;
  if (!onClick)
    return (
      <span className={classes}>
        <Icon size={13} />
        {text}
      </span>
    );
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={
        classes +
        " hover:brightness-95 focus-visible:ring-2 disabled:opacity-60"
      }
    >
      <Icon size={13} />
      {text}
    </button>
  );
}
