import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ClipboardList,
  Package,
  ReceiptText,
} from "lucide-react";
import { Header } from "@/components/layout/header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { CaseBoard } from "@/components/ms-outreach/case-board";
import { OfficePicker } from "@/components/ms-outreach/case-choices";
import { getRequestTenant } from "@/lib/tenant-context";
import { hasPermission } from "@/lib/auth";
import { caseFilters, type CaseFilters } from "@/lib/ms-cases";
import {
  casePageSize,
  loadCaseBoard,
  msCasesReadOnly,
} from "@/lib/ms-cases-store";

const path = "/ms-outreach/cases";
function href(filters: CaseFilters, changes: Partial<CaseFilters>) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries({ ...filters, ...changes })) {
    if (value && !(key === "page" && value === 1))
      params.set(key, String(value));
  }
  return params.size ? path + "?" + params : path;
}
async function readBoard(
  tenantId: string,
  query: Record<string, string | string[] | undefined>,
) {
  const parsed = caseFilters.safeParse(query);
  if (!parsed.success)
    return { error: parsed.error.issues[0].message } as const;
  try {
    return {
      data: await loadCaseBoard(tenantId, parsed.data),
      filters: parsed.data,
    } as const;
  } catch (error) {
    console.error(
      "[ms-cases] 一覧取得失敗",
      error instanceof Error ? error.name : "error",
    );
    return { error: "案件台帳を読み込めませんでした。" } as const;
  }
}

export default async function MsCasesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const ctx = await getRequestTenant();
  if (ctx?.code !== "luma" || !ctx.tenantId) notFound();
  const board = await readBoard(ctx.tenantId, await searchParams);
  const { data, filters } = board;
  const canEdit = !msCasesReadOnly && hasPermission(ctx.permission, "user");
  return (
    <>
      <Header
        title="MS案件管理"
        subtitle={
          canEdit ? "依頼・納品・請求書チェック" : "案件台帳（閲覧専用）"
        }
        right={
          <Link
            href="/ms-outreach"
            className="whitespace-nowrap text-sm underline underline-offset-4"
          >
            週次実績へ
          </Link>
        }
      />
      <main className="flex-1 space-y-4 overflow-y-auto bg-zinc-50 p-3 sm:p-6">
        {data && filters ? (
          <>
            <nav
              aria-label="確認状況で絞り込み"
              className="grid grid-cols-3 gap-2 sm:gap-3"
            >
              {(
                [
                  {
                    key: "",
                    name: "すべての案件",
                    count: data.total,
                    icon: ClipboardList,
                    color: "text-teal-900 bg-teal-50 border-teal-200",
                  },
                  {
                    key: "open",
                    name: "未納品",
                    count: data.open,
                    icon: Package,
                    color: "text-amber-900 bg-amber-50 border-amber-200",
                  },
                  {
                    key: "unchecked",
                    name: "請求書未確認",
                    count: data.unchecked,
                    icon: ReceiptText,
                    color: "text-rose-900 bg-rose-50 border-rose-200",
                  },
                ] as const
              ).map((item) => (
                <Link
                  key={item.key}
                  href={href(filters, { status: item.key, page: 1 })}
                  prefetch={false}
                  aria-current={
                    filters.status === item.key ? "page" : undefined
                  }
                  className={
                    "flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-3 sm:px-4 " +
                    item.color +
                    (filters.status === item.key
                      ? " ring-1 ring-inset ring-current"
                      : " hover:brightness-[.98]")
                  }
                >
                  <span className="inline-flex items-center gap-2 text-xs font-semibold sm:text-sm">
                    <item.icon size={16} />
                    {item.name}
                  </span>
                  <span className="text-xl font-semibold tabular-nums">
                    {item.count.toLocaleString("ja-JP")}
                    <small className="ml-1 text-xs font-medium">件</small>
                  </span>
                </Link>
              ))}
            </nav>
            <form
              method="get"
              action={path}
              key={href(filters, { page: 1 })}
              className="flex flex-wrap items-end gap-3 rounded-xl border bg-white p-4 shadow-sm"
            >
              <label className="grid gap-1 text-xs font-semibold">
                案件番号
                <Input
                  name="number"
                  className="h-10 w-36"
                  defaultValue={filters.number}
                  placeholder="例：638"
                />
              </label>
              <div className="grid w-48 gap-1 text-xs font-semibold">
                <span>事業所</span>
                <OfficePicker
                  all
                  offices={data.offices}
                  initial={filters.office}
                />
              </div>
              <label className="grid gap-1 text-xs font-semibold">
                納品月
                <Input
                  type="month"
                  name="month"
                  className="h-10"
                  defaultValue={filters.month}
                />
              </label>
              <label className="grid gap-1 text-xs font-semibold">
                確認状況
                <select
                  name="status"
                  defaultValue={filters.status}
                  className="h-10 rounded-lg border bg-white px-2.5 text-sm font-normal"
                >
                  <option value="">すべて</option>
                  <option value="open">未納品</option>
                  <option value="delivered">納品済み</option>
                  <option value="unchecked">請求書未確認</option>
                  <option value="checked">請求書確認済み</option>
                </select>
              </label>
              <Button type="submit" variant="outline" className="h-10">
                絞り込む
              </Button>
              <Link
                prefetch={false}
                href={path}
                className="p-2 text-xs text-zinc-600 underline"
              >
                クリア
              </Link>
            </form>
            <CaseBoard
              cases={data.cases}
              offices={data.offices}
              kinds={data.kinds}
              nextNumber={data.nextNumber}
              canEdit={canEdit}
              matches={data.matches}
              offset={(data.page - 1) * casePageSize}
            />
            <nav
              aria-label="案件一覧のページ送り"
              className="flex items-center justify-end gap-4 text-sm"
            >
              {data.page > 1 && (
                <Link
                  href={href(filters, { page: data.page - 1 })}
                  prefetch={false}
                  className="inline-flex items-center gap-1"
                >
                  <ArrowLeft size={15} />
                  前へ
                </Link>
              )}
              <span className="text-zinc-500">
                {data.page} / {data.pages} ページ
              </span>
              {data.page < data.pages && (
                <Link
                  href={href(filters, { page: data.page + 1 })}
                  prefetch={false}
                  className="inline-flex items-center gap-1"
                >
                  次へ
                  <ArrowRight size={15} />
                </Link>
              )}
            </nav>
          </>
        ) : (
          <div
            role="alert"
            className="space-y-2 rounded-xl border bg-white p-5 text-sm"
          >
            <p>{board.error}</p>
            <a href="" className="underline">
              再読み込み
            </a>
            　
            <Link href={path} className="underline">
              条件をクリア
            </Link>
          </div>
        )}
      </main>
    </>
  );
}
