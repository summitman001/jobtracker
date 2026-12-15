"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { idSchema } from "@/lib/validation";
import { applicationSchema, saveOptionsSchema } from "./schema";
import * as service from "./service";

function refresh() {
  revalidatePath("/applications");
  revalidatePath("/companies", "layout");
  revalidatePath("/");
}

export async function createApplicationAction(input: unknown, options?: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.createApplication(applicationSchema.parse(input), saveOptionsSchema.parse(options) ?? {});
    refresh();
  });
}

export async function updateApplicationAction(id: unknown, input: unknown, options?: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.updateApplication(idSchema.parse(id), applicationSchema.parse(input), saveOptionsSchema.parse(options) ?? {});
    refresh();
  });
}

export async function deleteApplicationAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.deleteApplication(idSchema.parse(id));
    refresh();
  });
}
