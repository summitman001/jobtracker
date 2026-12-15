"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { idSchema } from "@/lib/validation";
import { reminderSchema } from "./schema";
import * as service from "./service";

function refresh() {
  revalidatePath("/reminders");
  revalidatePath("/applications");
  revalidatePath("/");
}

export async function createReminderAction(input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.createReminder(reminderSchema.parse(input));
    refresh();
  });
}

export async function updateReminderAction(id: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.updateReminder(idSchema.parse(id), reminderSchema.parse(input));
    refresh();
  });
}

export async function completeReminderAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.completeReminder(idSchema.parse(id));
    refresh();
  });
}

export async function reopenReminderAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.reopenReminder(idSchema.parse(id));
    refresh();
  });
}

export async function deleteReminderAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.deleteReminder(idSchema.parse(id));
    refresh();
  });
}
