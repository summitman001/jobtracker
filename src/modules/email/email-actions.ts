"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { runAction, type ActionResult } from "@/lib/actions";
import { idSchema } from "@/lib/validation";
import { createDraft, discardDraft } from "./compose-service";
import { resolveUncertain, returnToDraft, sendDraft } from "./send-service";
import { checkReplies } from "./tracking-service";

const draftSchema = z.object({
  templateId: idSchema,
  applicationId: idSchema,
  contactId: idSchema,
  cvFileId: z.string().trim().max(64).optional().transform((v) => (v ? v : null)),
});
const sendOptionsSchema = z.object({ confirmResend: z.boolean().optional() }).optional();

function refresh() {
  revalidatePath("/email", "layout");
  revalidatePath("/applications");
  revalidatePath("/");
}

export async function createDraftAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const log = await createDraft(draftSchema.parse(input));
    refresh();
    return { id: log.id };
  });
}

/** Gönderim: yalnızca kayıt kimliği alınır; içerik istemciden kabul edilmez. */
export async function sendEmailAction(id: unknown, options?: unknown): Promise<ActionResult> {
  return runAction(async () => {
    try {
      await sendDraft(idSchema.parse(id), sendOptionsSchema.parse(options) ?? {});
    } finally {
      refresh(); // hata olsa da durum (FAILED/SENDING) ekrana yansısın
    }
  });
}

export async function discardDraftAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await discardDraft(idSchema.parse(id));
    refresh();
  });
}

export async function returnToDraftAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await returnToDraft(idSchema.parse(id));
    refresh();
  });
}

export async function resolveUncertainAction(id: unknown, outcome: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await resolveUncertain(idSchema.parse(id), z.enum(["SENT", "FAILED"]).parse(outcome));
    refresh();
  });
}

export async function checkRepliesAction(): Promise<ActionResult<{ checked: number; newReplies: number; errors: number }>> {
  return runAction(async () => {
    const result = await checkReplies();
    refresh();
    return result;
  });
}
