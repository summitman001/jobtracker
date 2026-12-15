import { ArrowLeft, ExternalLink, Pencil, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { PageHeader } from "@/components/layout/page-header";
import { Panel } from "@/components/shared/panel";
import { Button } from "@/components/ui/button";
import { formatDateTime } from "@/lib/dates";
import { CompanyFormDialog, DeleteCompanyButton, getCompany } from "@/modules/companies";
import { ApplicationFormDialog, CompanyApplicationsPanel } from "@/modules/applications";
import { listCvOptions } from "@/modules/cv";
import { ContactsPanel } from "@/modules/contacts";

export async function generateMetadata({ params }: PageProps<"/companies/[id]">): Promise<Metadata> {
  const { id } = await params;
  const company = await getCompany(id);
  return { title: company?.name ?? "Şirket" };
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm whitespace-pre-wrap">{children}</dd>
    </div>
  );
}

export default async function CompanyDetailPage({ params }: PageProps<"/companies/[id]">) {
  const { id } = await params;
  const company = await getCompany(id);
  if (!company) notFound();
  const cvs = await listCvOptions();

  return (
    <>
      <Link href="/companies" className="mb-3 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden /> Şirketler
      </Link>
      <PageHeader title={company.name} description={[company.industry, company.city].filter(Boolean).join(" · ") || undefined} />
      <div className="mb-6 flex flex-wrap gap-2">
        <CompanyFormDialog
          company={company}
          trigger={
            <Button variant="outline">
              <Pencil /> Düzenle
            </Button>
          }
        />
        <ApplicationFormDialog
          companies={[{ id: company.id, name: company.name }]}
          cvs={cvs}
          defaultCompanyId={company.id}
          trigger={
            <Button variant="outline">
              <Plus /> Başvuru ekle
            </Button>
          }
        />
        <DeleteCompanyButton id={company.id} name={company.name} contactCount={company._count.contacts} />
      </div>
      <div className="space-y-6">
        <Panel title="Şirket bilgileri">
          <dl className="grid gap-4 sm:grid-cols-2">
            <Field label="Web sitesi">
              {company.website ? (
                <a href={company.website} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 underline-offset-4 hover:underline">
                  {company.website.replace(/^https?:\/\//, "").replace(/\/$/, "")} <ExternalLink className="size-3" aria-hidden />
                </a>
              ) : (
                "—"
              )}
            </Field>
            <Field label="Eklenme tarihi">{formatDateTime(company.createdAt)}</Field>
            <Field label="Açıklama">{company.description ?? "—"}</Field>
            <Field label="Notlar">{company.notes ?? "—"}</Field>
            <Field label="Bağlı başvurular">{company._count.applications}</Field>
          </dl>
        </Panel>
        <ContactsPanel companyId={company.id} />
        <CompanyApplicationsPanel companyId={company.id} />
      </div>
    </>
  );
}
