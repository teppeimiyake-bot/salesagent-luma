"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { ArrowUpRight, ClipboardList, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatCaseNumber, type MsCase } from "@/lib/ms-cases";
import { setMsCaseStatus } from "@/app/(app)/ms-outreach/cases/actions";
import { CaseEditor } from "./case-editor";
import { OfficeChip, StatusButton } from "./case-choices";

export function CaseBoard({
  cases,
  offices,
  kinds,
  nextNumber,
  canEdit,
  matches,
  offset,
}: {
  cases: MsCase[];
  offices: string[];
  kinds: string[];
  nextNumber: number;
  canEdit: boolean;
  matches: number;
  offset: number;
}) {
  const [selected, setSelected] = useState<MsCase | "new" | null>(null);
  const [message, setMessage] = useState("");
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");
  const [pending, startChange] = useTransition();
  const locking = useRef(false);
  function open(row: MsCase | "new") {
    setMessage("");
    setSaved("");
    setError("");
    setSelected(row);
  }
  function toggle(row: MsCase, field: "delivered" | "invoiced") {
    if (!canEdit || locking.current) return;
    setMessage("");
    setSaved("");
    setError("");
    locking.current = true;
    startChange(async () => {
      try {
        const result = await setMsCaseStatus({
          id: row.id,
          version: row.version,
          field,
          value: !row[field],
        });
        if ("error" in result) setError(result.error);
        else
          setMessage(
            formatCaseNumber(row.number) +
              " の" +
              (field === "delivered" ? "納品状況" : "請求書チェック") +
              "を更新しました。",
          );
      } catch {
        setError(
          "保存結果を確認できませんでした。一覧を再読み込みしてください。",
        );
      } finally {
        locking.current = false;
      }
    });
  }
  return (
    <section className="overflow-hidden rounded-xl border border-zinc-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-4">
        <div className="flex items-baseline gap-2">
          <h2 className="font-semibold text-zinc-900">案件一覧</h2>
          <span className="text-xs text-zinc-500">
            {matches ? offset + 1 + "–" + (offset + cases.length) + " / " : ""}
            {matches.toLocaleString("ja-JP")}件
          </span>
        </div>
        {canEdit && (
          <Button
            onClick={() => open("new")}
            className="bg-teal-800 hover:bg-teal-900"
          >
            <Plus size={16} />
            案件を登録
          </Button>
        )}
      </div>
      {(message || saved) && (
        <p
          role="status"
          className="border-t bg-emerald-50 px-4 py-2 text-sm text-emerald-900"
        >
          {saved ? (
            <>
              <Link
                prefetch={false}
                href={"/ms-outreach/cases?number=" + encodeURIComponent(saved)}
                className="underline"
              >
                {saved}
              </Link>{" "}
              を保存しました。
            </>
          ) : (
            message
          )}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="border-t bg-rose-50 px-4 py-2 text-sm text-rose-900"
        >
          {error}{" "}
          <a className="underline" href="">
            再読み込み
          </a>
        </p>
      )}
      {cases.length ? (
        <div className="overflow-x-auto">
          <table className="w-full whitespace-nowrap text-left text-sm [&_td]:px-3 [&_td]:py-3 [&_th]:px-3 [&_th]:py-2">
            <thead className="border-y bg-zinc-50 text-xs text-zinc-600">
              <tr>
                {[
                  "案件番号・種類",
                  "事業所",
                  "依頼日",
                  "納品日",
                  "送付実績 / 件数",
                  "納品",
                  "請求書",
                  "シート",
                ].map((h) => (
                  <th scope="col" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100">
              {cases.map((c) => (
                <tr key={c.id} className="hover:bg-zinc-50/80">
                  <td>
                    <button
                      type="button"
                      onClick={() => open(c)}
                      className="rounded text-left font-mono text-sm font-semibold text-teal-900 underline decoration-teal-300 underline-offset-4 hover:text-teal-700"
                    >
                      {formatCaseNumber(c.number)}
                    </button>
                    <p className="mt-1 text-xs text-zinc-600">{c.kind}</p>
                  </td>
                  <td>{c.office ? <OfficeChip name={c.office} /> : "—"}</td>
                  <td className="tabular-nums text-zinc-600">
                    {c.requested ?? "—"}
                  </td>
                  <td className="tabular-nums">{c.delivery ?? "—"}</td>
                  <td className="tabular-nums">
                    <strong className="font-semibold">
                      {c.sent?.toLocaleString("ja-JP") ?? "—"}
                    </strong>
                    <span className="text-zinc-500">
                      {" "}
                      / {c.quantity?.toLocaleString("ja-JP") ?? "—"}
                    </span>
                  </td>
                  <td>
                    <StatusButton
                      field="delivered"
                      active={c.delivered}
                      disabled={pending}
                      label={
                        formatCaseNumber(c.number) +
                        " " +
                        (c.delivered ? "未納品に戻す" : "納品済みにする")
                      }
                      onClick={
                        canEdit ? () => toggle(c, "delivered") : undefined
                      }
                    />
                  </td>
                  <td>
                    <StatusButton
                      field="invoiced"
                      active={c.invoiced}
                      disabled={pending}
                      label={
                        formatCaseNumber(c.number) +
                        " " +
                        (c.invoiced
                          ? "請求書を未確認に戻す"
                          : "請求書を確認済みにする")
                      }
                      onClick={
                        canEdit ? () => toggle(c, "invoiced") : undefined
                      }
                    />
                  </td>
                  <td>
                    {c.sheet && /^https?:\/\//i.test(c.sheet) ? (
                      <a
                        target="_blank"
                        rel="noreferrer"
                        href={c.sheet}
                        aria-label={
                          formatCaseNumber(c.number) + " のシートを開く"
                        }
                        className="inline-flex items-center gap-1 rounded-md border px-2 py-1 text-xs hover:bg-white"
                      >
                        開く
                        <ArrowUpRight size={13} />
                      </a>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="grid justify-items-center gap-2 border-t p-8 text-sm text-zinc-500">
          <ClipboardList size={24} />
          条件に合う案件はありません。
        </div>
      )}
      {selected && (
        <CaseEditor
          row={selected === "new" ? null : selected}
          canEdit={canEdit}
          offices={offices}
          kinds={kinds}
          nextNumber={nextNumber}
          close={() => setSelected(null)}
          saved={(n) => {
            setSaved(n);
            setSelected(null);
          }}
        />
      )}
    </section>
  );
}
