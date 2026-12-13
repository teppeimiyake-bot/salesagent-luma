import { Prisma, type MsOutreachCase } from "@prisma/client";
import { prisma } from "@/lib/db";
import type { CaseFilters, CaseFields, MsCase } from "./ms-cases";

export const casePageSize = 30;
export const msCasesReadOnly = process.env.MS_CASES_READ_ONLY === "1";
const caseDate = (day: string | null) =>
  day ? new Date(day + "T00:00:00Z") : null;

function forBoard(row: MsOutreachCase): MsCase {
  const {
    id,
    number,
    kind,
    office,
    quantity,
    sent,
    sheet,
    notes,
    delivered,
    invoiced,
    version,
  } = row;
  return {
    id,
    number,
    kind,
    office,
    quantity,
    sent,
    sheet,
    notes,
    delivered,
    invoiced,
    version,
    requested: row.requested?.toISOString().slice(0, 10) ?? null,
    delivery: row.delivery?.toISOString().slice(0, 10) ?? null,
  };
}

export async function loadCaseBoard(tenantId: string, filters: CaseFilters) {
  const base: Prisma.MsOutreachCaseWhereInput = { tenantId };
  if (filters.number)
    base.number = Number(filters.number.replace(/^MS-CASE-/i, ""));
  if (filters.office) base.office = filters.office;
  if (filters.month) {
    const start = new Date(filters.month + "-01T00:00:00Z");
    const end = new Date(start);
    end.setUTCMonth(end.getUTCMonth() + 1);
    base.delivery = { gte: start, lt: end };
  }
  const where = { ...base };
  if (filters.status === "open" || filters.status === "delivered")
    where.delivered = filters.status === "delivered";
  if (filters.status === "unchecked" || filters.status === "checked")
    where.invoiced = filters.status === "checked";
  const [total, open, unchecked, matches, offices, kinds, highest] =
    await Promise.all([
      prisma.msOutreachCase.count({ where: base }),
      prisma.msOutreachCase.count({ where: { ...base, delivered: false } }),
      prisma.msOutreachCase.count({ where: { ...base, invoiced: false } }),
      prisma.msOutreachCase.count({ where }),
      prisma.msCaseOffice.findMany({
        where: { tenantId },
        select: { name: true },
        orderBy: { name: "asc" },
      }),
      prisma.msOutreachCase.groupBy({
        by: ["kind"],
        where: { tenantId },
        _count: { kind: true },
        orderBy: { _count: { kind: "desc" } },
      }),
      prisma.msOutreachCase.aggregate({
        where: { tenantId },
        _max: { number: true },
      }),
    ]);
  const pages = Math.max(1, Math.ceil(matches / casePageSize));
  const page = Math.min(pages, filters.page);
  const rows = await prisma.msOutreachCase.findMany({
    where,
    orderBy: { number: "desc" },
    skip: (page - 1) * casePageSize,
    take: casePageSize,
  });
  return {
    cases: rows.map(forBoard),
    offices: offices.map((o) => o.name),
    kinds: kinds.map((k) => k.kind),
    total,
    open,
    unchecked,
    matches,
    pages,
    page,
    nextNumber: (highest._max.number ?? 0) + 1,
  };
}

export function caseData(values: CaseFields) {
  return {
    ...values,
    requested: caseDate(values.requested),
    delivery: caseDate(values.delivery),
  };
}
