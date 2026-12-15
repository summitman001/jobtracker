"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { idSchema } from "@/lib/validation";
import { emailTemplateSchema } from "./template-schema";
import * as service from "./template-service";

export async function createEmailTemplateAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.createEmailTemplate(emailTemplateSchema.parse(input));
    revalidatePath("/email");
  });
}

export async function updateEmailTemplateAction(id: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.updateEmailTemplate(idSchema.parse(id), emailTemplateSchema.parse(input));
    revalidatePath("/email");
  });
}

export async function deleteEmailTemplateAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.deleteEmailTemplate(idSchema.parse(id));
    revalidatePath("/email");
  });
}
