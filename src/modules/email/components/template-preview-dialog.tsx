"use client";

import { Eye, TriangleAlert } from "lucide-react";
import { useState } from "react";
import { FormField } from "@/components/shared/form-field";
import { NativeSelect } from "@/components/shared/native-select";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { renderTemplate, TEMPLATE_VARIABLES, TemplateError, type TemplateValues, type TemplateVariable } from "../template-engine";

export type PreviewSource = { id: string; position: string; company: string; contacts: { id: string; name: string }[] };

/**
 * Önizleme tarayıcıda, sunucuyla aynı motorla yapılır. Değerler elle girilir veya gerçek bir başvurudan doldurulur;
 * hiçbir örnek/sahte değer önceden yazılmaz. Çıktı düz metindir ve React tarafından kaçışlanarak gösterilir.
 */
export function TemplatePreviewDialog({ template, sources }: { template: { name: string; subject: string; body: string }; sources: PreviewSource[] }) {
  const [values, setValues] = useState<Record<TemplateVariable, string>>({ company: "", position: "", contactName: "", senderName: "" });
  const [sourceId, setSourceId] = useState("");
  const source = sources.find((s) => s.id === sourceId);

  function pickSource(id: string) {
    setSourceId(id);
    const s = sources.find((x) => x.id === id);
    setValues((v) => ({ ...v, company: s?.company ?? "", position: s?.position ?? "", contactName: s?.contacts[0]?.name ?? "" }));
  }

  let output: { subject: string; body: string } | null = null;
  let problem: string | null = null;
  try {
    output = renderTemplate(template, values as TemplateValues);
  } catch (err) {
    problem = err instanceof TemplateError ? err.message : "Önizleme oluşturulamadı.";
  }

  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label={`${template.name} şablonunu önizle`}>
          <Eye />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Önizleme: {template.name}</DialogTitle>
          <DialogDescription>Değerleri elle girin ya da bir başvurudan doldurun. Bu ekran e-posta göndermez.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          {sources.length > 0 ? (
            <FormField label="Başvurudan doldur" htmlFor="pv-source">
              <NativeSelect id="pv-source" value={sourceId} onChange={(e) => pickSource(e.target.value)}>
                <option value="">Seçilmedi</option>
                {sources.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.company} · {s.position}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          ) : null}
          {source && source.contacts.length > 1 ? (
            <FormField label="İletişim kişisi" htmlFor="pv-contact">
              <NativeSelect id="pv-contact" onChange={(e) => setValues((v) => ({ ...v, contactName: source.contacts.find((c) => c.id === e.target.value)?.name ?? "" }))}>
                {source.contacts.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </FormField>
          ) : null}
          <div className="grid gap-3 sm:grid-cols-2">
            {(Object.keys(TEMPLATE_VARIABLES) as TemplateVariable[]).map((name) => (
              <FormField key={name} label={TEMPLATE_VARIABLES[name]} htmlFor={`pv-${name}`}>
                <Input id={`pv-${name}`} value={values[name]} onChange={(e) => setValues((v) => ({ ...v, [name]: e.target.value }))} />
              </FormField>
            ))}
          </div>

          {problem ? (
            <div role="alert" className="flex gap-2.5 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
              <TriangleAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden />
              <p>{problem}</p>
            </div>
          ) : output ? (
            <div className="rounded-lg border">
              <div className="border-b px-3 py-2 text-sm">
                <span className="text-muted-foreground">Konu: </span>
                <span className="font-medium">{output.subject}</span>
              </div>
              <pre className="max-h-72 overflow-auto px-3 py-3 font-sans text-sm leading-relaxed whitespace-pre-wrap">{output.body}</pre>
            </div>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
