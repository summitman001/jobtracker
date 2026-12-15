"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { privacyEmailSchema, retentionSchema } from "./schema";
import * as service from "./service";

export async function summarizeSubjectAction(input: unknown): Promise<ActionResult<service.PrivacySummary & { email: string }>> {
  return runAction(async () => {
    const { email } = privacyEmailSchema.parse(input);
    return { email, ...(await service.summarizeSubject(email)) };
  });
}

export async function eraseSubjectAction(input: unknown): Promise<ActionResult<service.PrivacySummary>> {
  return runAction(async () => {
    const { email } = privacyEmailSchema.parse(input);
    const result = await service.eraseSubject(email);
    revalidatePath("/", "layout");
    return result;
  });
}

export async function countStaleAction(input: unknown): Promise<ActionResult<{ count: number }>> {
  return runAction(async () => ({ count: await service.countStaleEmailLogs(retentionSchema.parse(input).months) }));
}

export async function purgeStaleAction(input: unknown): Promise<ActionResult<{ count: number }>> {
  return runAction(async () => {
    const count = await service.purgeStaleEmailLogs(retentionSchema.parse(input).months);
    revalidatePath("/", "layout");
    return { count };
  });
}
