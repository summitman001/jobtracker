"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { FormField } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { updateProfileAction } from "../actions";
import { profileSchema, type ProfileData, type ProfileValues } from "../schema";

export function ProfileForm({ initial }: { initial: { displayName: string | null; dailySendLimit: number } }) {
  const form = useForm<ProfileValues, unknown, ProfileData>({
    resolver: zodResolver(profileSchema),
    defaultValues: { displayName: initial.displayName ?? "", dailySendLimit: initial.dailySendLimit },
  });
  const { register, handleSubmit, setError, formState } = form;
  const { errors, isSubmitting } = formState;

  async function onSubmit() {
    // Sunucuya ham değerler gider; sunucu aynı şemayla yeniden doğrular.
    const result = await updateProfileAction(form.getValues());
    if (!result.ok) {
      for (const [f, message] of Object.entries(result.fieldErrors ?? {})) setError(f as keyof ProfileValues, { message });
      if (!result.fieldErrors) toast.error(result.error);
      return;
    }
    toast.success("Ayarlar kaydedildi.");
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <FormField label="Adınız (gönderen adı)" htmlFor="set-name" error={errors.displayName?.message} hint="Şablonlardaki {{senderName}} yerine yazılır. E-posta göndermek için gereklidir.">
        <Input id="set-name" autoComplete="name" aria-invalid={!!errors.displayName} {...register("displayName")} />
      </FormField>
      <FormField label="Günlük gönderim sınırı" htmlFor="set-limit" error={errors.dailySendLimit?.message} hint="Bir günde (İstanbul saatine göre) gönderilebilecek en fazla e-posta sayısı.">
        <Input id="set-limit" type="number" min={1} max={100} inputMode="numeric" className="w-32" aria-invalid={!!errors.dailySendLimit} {...register("dailySendLimit")} />
      </FormField>
      <Button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Kaydediliyor…" : "Kaydet"}
      </Button>
    </form>
  );
}
