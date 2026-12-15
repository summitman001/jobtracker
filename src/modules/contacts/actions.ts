"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { idSchema } from "@/lib/validation";
import { contactSchema } from "./schema";
import * as service from "./service";

export async function createContactAction(companyId: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.createContact(idSchema.parse(companyId), contactSchema.parse(input));
    revalidatePath("/companies", "layout");
  });
}

export async function updateContactAction(id: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.updateContact(idSchema.parse(id), contactSchema.parse(input));
    revalidatePath("/companies", "layout");
  });
}

export async function deleteContactAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.deleteContact(idSchema.parse(id));
    revalidatePath("/companies", "layout");
  });
}
