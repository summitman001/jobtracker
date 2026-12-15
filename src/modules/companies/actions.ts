"use server";

import { revalidatePath } from "next/cache";
import { runAction, type ActionResult } from "@/lib/actions";
import { idSchema } from "@/lib/validation";
import { companySchema } from "./schema";
import * as service from "./service";

export async function createCompanyAction(input: unknown): Promise<ActionResult<{ id: string }>> {
  return runAction(async () => {
    const company = await service.createCompany(companySchema.parse(input));
    revalidatePath("/companies");
    return { id: company.id };
  });
}

export async function updateCompanyAction(id: unknown, input: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.updateCompany(idSchema.parse(id), companySchema.parse(input));
    revalidatePath("/companies", "layout");
  });
}

export async function deleteCompanyAction(id: unknown): Promise<ActionResult> {
  return runAction(async () => {
    await service.deleteCompany(idSchema.parse(id));
    revalidatePath("/companies", "layout");
  });
}
