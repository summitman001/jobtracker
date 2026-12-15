"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { profileSchema } from "./schema";
import * as service from "./service";

export async function updateProfileAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.updateProfile(profileSchema.parse(input));
    revalidatePath("/settings");
    revalidatePath("/email");
  });
}

export async function disconnectGmailAction(): Promise<ActionResult<{ revoked: boolean }>> {
  return runAction(async () => {
    const result = await service.disconnectGmail();
    revalidatePath("/settings");
    revalidatePath("/email");
    return result;
  });
}
