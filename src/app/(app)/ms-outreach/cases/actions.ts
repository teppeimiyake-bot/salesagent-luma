"use server";

import { z } from "zod";
import { Prisma } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/db";
import { getRequestTenant } from "@/lib/tenant-context";
import { hasPermission } from "@/lib/auth";
import {
  caseFields,
  caseTarget,
  formatCaseNumber,
  officeName,
  todayInJapan,
} from "@/lib/ms-cases";
import { caseData, msCasesReadOnly } from "@/lib/ms-cases-store";

const path = "/ms-outreach/cases";
const forbidden = "案件の変更にはLumaの編集権限が必要です。";
const conflict =
  "この案件は他の操作で更新されています。一覧を再読み込みしてください。";
async function editableTenant() {
  const ctx = await getRequestTenant();
  return !msCasesReadOnly &&
    ctx?.code === "luma" &&
    hasPermission(ctx.permission, "user")
    ? ctx.tenantId
    : null;
}
const form = z.object({ target: caseTarget.nullable(), values: caseFields });
export async function saveMsCase(
  payload: unknown,
): Promise<{ number: string } | { error: string }> {
  const tenantId = await editableTenant();
  if (!tenantId) return { error: forbidden };
  const parsed = form.safeParse(payload);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  const { target, values } = parsed.data;
  try {
    const data = caseData(values);
    if (target) {
      const result = await prisma.msOutreachCase.updateMany({
        where: { tenantId, ...target },
        data: { ...data, version: { increment: 1 } },
      });
      if (!result.count) return { error: conflict };
    } else {
      await prisma.msOutreachCase.create({ data: { ...data, tenantId } });
    }
    revalidatePath(path);
    return { number: formatCaseNumber(values.number) };
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError) {
      if (e.code === "P2002")
        return {
          error: "その案件番号は登録済みです。別の番号を入力してください。",
        };
      if (e.code === "P2003")
        return { error: "事業所を候補から選ぶか、新しく追加してください。" };
    }
    return {
      error:
        "案件を保存できませんでした。一覧を再読み込みして確認してください。",
    };
  }
}

export async function addMsCaseOffice(
  input: unknown,
): Promise<{ name: string } | { error: string }> {
  const tenantId = await editableTenant();
  if (!tenantId) return { error: forbidden };
  const parsed = officeName.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };
  try {
    await prisma.msCaseOffice.createMany({
      data: [{ tenantId, name: parsed.data }],
      skipDuplicates: true,
    });
    revalidatePath(path);
    return { name: parsed.data };
  } catch {
    return { error: "事業所を追加できませんでした。" };
  }
}

const statusChange = caseTarget.extend({
  field: z.enum(["delivered", "invoiced"]),
  value: z.boolean(),
});
export async function setMsCaseStatus(
  payload: unknown,
): Promise<{ ok: true } | { error: string }> {
  const tenantId = await editableTenant();
  if (!tenantId) return { error: forbidden };
  const parsed = statusChange.safeParse(payload);
  if (!parsed.success) return { error: "変更内容を確認してください。" };
  const { id, version, field, value } = parsed.data;
  try {
    const where = { id, version, tenantId };
    const data: Prisma.MsOutreachCaseUpdateManyMutationInput = {
      [field]: value,
      version: { increment: 1 },
    };
    if (field === "delivered" && value) {
      const row = await prisma.msOutreachCase.findFirst({
        where,
        select: { delivery: true },
      });
      if (!row) return { error: conflict };
      if (!row.delivery) data.delivery = new Date(todayInJapan());
    }
    const result = await prisma.msOutreachCase.updateMany({ where, data });
    if (!result.count) return { error: conflict };
    revalidatePath(path);
    return { ok: true };
  } catch {
    return {
      error: "確認状況を保存できませんでした。再読み込みしてください。",
    };
  }
}
