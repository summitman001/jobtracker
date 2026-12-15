"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { AppError } from "@/lib/errors";
import { idSchema } from "@/lib/validation";
import { cvMetaSchema, cvUpdateSchema } from "./schema";
import * as service from "./service";

function refresh() {
  revalidatePath("/cv");
  revalidatePath("/applications");
  revalidatePath("/companies", "layout");
}

export async function uploadCvAction(formData: FormData): Promise<ActionResult> {
  return runAction(async () => {
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) throw new AppError("Bir PDF dosyası seçin.", "VALIDATION");
    const { description } = cvMetaSchema.parse({ description: String(formData.get("description") ?? "") });
    const bytes = new Uint8Array(await file.arrayBuffer());
    await service.uploadCv({ name: file.name, type: file.type, bytes, description });
    refresh();
  });
}

export async function updateCvAction(id: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.updateCv(idSchema.parse(id), cvUpdateSchema.parse(input));
    refresh();
  });
}

export async function setCvArchivedAction(id: unknown, archived: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.setCvArchived(idSchema.parse(id), archived === true);
    refresh();
  });
}

export async function deleteCvAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.deleteCv(idSchema.parse(id));
    refresh();
  });
}
