"use client";

import { Download, Trash2 } from "lucide-react";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { countStaleAction, eraseSubjectAction, purgeStaleAction, summarizeSubjectAction } from "../actions";

type Found = { email: string; contacts: number; emailLogs: number };

export function PrivacyTools() {
  const [email, setEmail] = useState("");
  const [found, setFound] = useState<Found | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  const [months, setMonths] = useState("12");
  const [stale, setStale] = useState<{ months: number; count: number } | null>(null);
  const [staleError, setStaleError] = useState<string | null>(null);

  function search() {
    setError(null);
    setFound(null);
    start(async () => {
      const r = await summarizeSubjectAction({ email });
      if (r.ok) setFound(r.data);
      else setError(r.fieldErrors?.email ?? r.error);
    });
  }

  function countStale() {
    setStaleError(null);
    setStale(null);
    start(async () => {
      const r = await countStaleAction({ months });
      if (r.ok) setStale({ months: Number(months), count: r.data.count });
      else setStaleError(r.fieldErrors?.months ?? r.error);
    });
  }

  return (
    <div className="space-y-8">
      <section aria-labelledby="kvkk-subject" className="space-y-3">
        <div>
          <h3 id="kvkk-subject" className="text-sm font-medium">
            Bir kişinin verileri
          </h3>
          <p className="text-sm text-muted-foreground">
            E-posta adresine göre kişi kaydını ve bu adresle yazışmaları bulun; JSON olarak indirin ya da kalıcı olarak silin. Başvurular, şirketler ve CV&apos;ler silinmez.
          </p>
        </div>
        <form
          className="flex flex-wrap items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
        >
          <div className="min-w-56 flex-1">
            <label htmlFor="kvkk-email" className="sr-only">
              Kişinin e-posta adresi
            </label>
            <Input id="kvkk-email" type="email" autoComplete="off" placeholder="ik@sirket.com" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!error} aria-describedby={error ? "kvkk-email-err" : undefined} />
            {error ? (
              <p id="kvkk-email-err" role="alert" className="mt-1 text-xs text-destructive">
                {error}
              </p>
            ) : null}
          </div>
          <Button type="submit" variant="outline" disabled={pending || email.trim() === ""}>
            Ara
          </Button>
        </form>
        {found ? (
          <div role="status" className="space-y-3 rounded-lg border p-3 text-sm">
            <p>
              <span className="font-medium">{found.email}</span>: {found.contacts} kişi kaydı, {found.emailLogs} e-posta kaydı.
            </p>
            {found.contacts + found.emailLogs === 0 ? (
              <p className="text-muted-foreground">Bu adresle ilişkili kayıt yok.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href={`/api/privacy/export?email=${encodeURIComponent(found.email)}`} download>
                    <Download /> JSON indir
                  </a>
                </Button>
                <ConfirmDialog
                  trigger={
                    <Button variant="destructive" size="sm">
                      <Trash2 /> Verilerini sil
                    </Button>
                  }
                  title="Bu kişinin verileri silinsin mi?"
                  description={`${found.email} adresine ait ${found.contacts} kişi kaydı ve ${found.emailLogs} e-posta kaydı kalıcı olarak silinecek. Bu işlem geri alınamaz. Yedeklerde kopya kalabilir.`}
                  confirmLabel="Kalıcı olarak sil"
                  onConfirm={async () => {
                    const r = await eraseSubjectAction({ email: found.email });
                    if (!r.ok) {
                      toast.error(r.error);
                      return false;
                    }
                    toast.success(`${r.data.contacts} kişi ve ${r.data.emailLogs} e-posta kaydı silindi.`);
                    setFound({ email: found.email, contacts: 0, emailLogs: 0 });
                    return true;
                  }}
                />
              </div>
            )}
          </div>
        ) : null}
      </section>

      <section aria-labelledby="kvkk-retention" className="space-y-3">
        <div>
          <h3 id="kvkk-retention" className="text-sm font-medium">
            Eski e-posta kayıtlarını temizle
          </h3>
          <p className="text-sm text-muted-foreground">Gönderilmiş, başarısız veya alınmış ve seçilen süreden eski e-posta kayıtları silinir. Taslaklar ve gönderimi süren kayıtlar korunur. Otomatik silme yoktur.</p>
        </div>
        <form
          className="flex flex-wrap items-start gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            countStale();
          }}
        >
          <div>
            <label htmlFor="kvkk-months" className="sr-only">
              Saklama süresi (ay)
            </label>
            <Input id="kvkk-months" type="number" inputMode="numeric" min={1} max={120} className="w-28" value={months} onChange={(e) => setMonths(e.target.value)} aria-invalid={!!staleError} />
            {staleError ? (
              <p role="alert" className="mt-1 text-xs text-destructive">
                {staleError}
              </p>
            ) : null}
          </div>
          <span className="pt-2 text-sm text-muted-foreground">aydan eski</span>
          <Button type="submit" variant="outline" disabled={pending}>
            Say
          </Button>
        </form>
        {stale ? (
          <div role="status" className="flex flex-wrap items-center gap-3 rounded-lg border p-3 text-sm">
            <span>
              {stale.months} aydan eski {stale.count} e-posta kaydı var.
            </span>
            {stale.count > 0 ? (
              <ConfirmDialog
                trigger={
                  <Button variant="destructive" size="sm">
                    <Trash2 /> Temizle
                  </Button>
                }
                title="Eski e-posta kayıtları silinsin mi?"
                description={`${stale.months} aydan eski ${stale.count} e-posta kaydı kalıcı olarak silinecek. Bu işlem geri alınamaz.`}
                confirmLabel="Kalıcı olarak sil"
                onConfirm={async () => {
                  const r = await purgeStaleAction({ months: stale.months });
                  if (!r.ok) {
                    toast.error(r.error);
                    return false;
                  }
                  toast.success(`${r.data.count} e-posta kaydı silindi.`);
                  setStale({ months: stale.months, count: 0 });
                  return true;
                }}
              />
            ) : null}
          </div>
        ) : null}
      </section>
    </div>
  );
}
