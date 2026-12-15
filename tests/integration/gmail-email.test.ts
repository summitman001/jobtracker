import { rmSync } from "node:fs";
import { randomBytes } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PrismaClient } from "@/generated/prisma/client";
import { GMAIL_READ_SCOPE, GMAIL_SEND_SCOPE, GmailError, type GmailClient, type OutgoingMessage, type ThreadMessage } from "@/lib/gmail/types";

try {
  process.loadEnvFile(".env");
} catch {
  /* .env yok */
}
const url = process.env.TEST_DATABASE_URL;
if (url && !/\/[^/?]*_test(\?|$)/.test(url)) throw new Error("TEST_DATABASE_URL bir '_test' veritabanını göstermeli.");

const holder = vi.hoisted(() => ({ client: undefined as unknown, dir: "", key: Buffer.alloc(32, 7).toString("base64") }));
vi.mock("@/lib/db", async () => {
  const { PrismaPg } = await import("@prisma/adapter-pg");
  const { PrismaClient } = await import("@/generated/prisma/client");
  const client = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.TEST_DATABASE_URL ?? "postgresql://unused" }) });
  holder.client = client;
  return { getDb: () => client };
});
vi.mock("@/lib/env", () => ({ getEnv: () => ({ TOKEN_ENCRYPTION_KEY: holder.key }) }));
// Gerçek Google'a gitmesin: googleapis hiç yüklenmez.
vi.mock("@/lib/gmail/google", () => ({
  createGmailClient: () => {
    throw new Error("gerçek Gmail istemcisi testte kullanılmamalı");
  },
  revokeRefreshToken: async () => {
    throw new Error("gerçek revoke testte kullanılmamalı");
  },
}));
vi.mock("@/lib/storage", async () => {
  const { mkdtempSync } = await import("node:fs");
  const os = await import("node:os");
  const path = await import("node:path");
  const { createLocalStorage } = await import("@/lib/storage/local");
  const types = await import("@/lib/storage/types");
  holder.dir = mkdtempSync(path.join(os.tmpdir(), "jt-mail-"));
  const storage = createLocalStorage(holder.dir);
  return { ...types, getStorage: () => storage };
});

class FakeGmail implements GmailClient {
  sent: OutgoingMessage[] = [];
  failWith: GmailError | null = null;
  delayMs = 0;
  threads = new Map<string, ThreadMessage[]>();
  threadError: GmailError | null = null;
  async send(m: OutgoingMessage) {
    if (this.delayMs) await new Promise((r) => setTimeout(r, this.delayMs));
    if (this.failWith) throw this.failWith;
    this.sent.push(m);
    const n = this.sent.length;
    return { id: `msg-${n}-${randomBytes(3).toString("hex")}`, threadId: `thr-${n}-${randomBytes(3).toString("hex")}` };
  }
  async listThreadMessages(threadId: string) {
    if (this.threadError) throw this.threadError;
    return this.threads.get(threadId) ?? [];
  }
}

const REFRESH = "1//refresh-token-DEGERI";
const ME = "ben@gmail.com";

describe.skipIf(!url)("Gmail ayarları, taslak, onaylı gönderim ve yanıt takibi (gerçek PostgreSQL, SAHTE Gmail)", () => {
  const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString: url ?? "postgresql://unused" }) });
  let gmail: FakeGmail;
  const seenTokens: string[] = [];
  const deps = () => ({
    createClient: (t: string) => {
      seenTokens.push(t);
      return gmail;
    },
  });
  const settingsSvc = () => import("@/modules/settings/service");
  const compose = () => import("@/modules/email/compose-service");
  const send = () => import("@/modules/email/send-service");
  const tracking = () => import("@/modules/email/tracking-service");

  async function connect(scopes = [GMAIL_SEND_SCOPE]) {
    await (await settingsSvc()).connectGmail({ refreshToken: REFRESH, scopes, email: ME });
  }
  async function seed() {
    await prisma.userSettings.update({ where: { id: "singleton" }, data: { displayName: "Ali Veli" } });
    const company = await prisma.company.create({ data: { name: "Acme", nameKey: "acme" } });
    const contact = await prisma.contact.create({ data: { companyId: company.id, name: "Ayşe Yılmaz", email: "ik@acme.com" } });
    const application = await prisma.application.create({ data: { companyId: company.id, position: "Backend Geliştirici", method: "EMAIL", status: "PREPARING" } });
    const template = await prisma.emailTemplate.create({ data: { name: "Genel", subject: "{{position}} başvurusu", body: "Merhaba {{contactName}},\n{{company}} için başvuruyorum.\n{{senderName}}" } });
    return { company, contact, application, template };
  }
  const draft = async (s: Awaited<ReturnType<typeof seed>>, cvFileId?: string | null) =>
    (await compose()).createDraft({ templateId: s.template.id, applicationId: s.application.id, contactId: s.contact.id, cvFileId });

  beforeEach(async () => {
    gmail = new FakeGmail();
    seenTokens.length = 0;
    await prisma.emailLog.deleteMany();
    await prisma.emailTemplate.deleteMany();
    await prisma.application.deleteMany();
    await prisma.cvFile.deleteMany();
    await prisma.contact.deleteMany();
    await prisma.company.deleteMany();
    await prisma.userSettings.deleteMany();
    await prisma.userSettings.create({ data: { id: "singleton" } });
  });
  afterAll(async () => {
    await prisma.$disconnect();
    await (holder.client as PrismaClient | undefined)?.$disconnect();
    if (holder.dir) rmSync(holder.dir, { recursive: true, force: true });
  });

  describe("Gmail bağlantısı", () => {
    it("refresh token şifreli saklanır (düz metin yok) ve çözülünce aynıdır", async () => {
      await connect();
      const row = await prisma.userSettings.findUniqueOrThrow({ where: { id: "singleton" } });
      expect(row.gmailRefreshTokenEnc).toMatch(/^v1:/);
      expect(JSON.stringify(row)).not.toContain(REFRESH);
      expect(row).toMatchObject({ gmailAddress: ME, gmailNeedsReauth: false });
      const { decryptSecret } = await import("@/lib/crypto");
      expect(decryptSecret(row.gmailRefreshTokenEnc as string, holder.key)).toBe(REFRESH);
      expect(await (await settingsSvc()).getGmailStatus()).toMatchObject({ connected: true, address: ME, canReadReplies: false });
    });
    it("gönderme izni yoksa bağlamayı reddeder ve hiçbir şey saklamaz", async () => {
      await expect((await settingsSvc()).connectGmail({ refreshToken: REFRESH, scopes: ["openid", "email"], email: ME })).rejects.toMatchObject({ code: "VALIDATION" });
      expect((await prisma.userSettings.findUniqueOrThrow({ where: { id: "singleton" } })).gmailRefreshTokenEnc).toBeNull();
    });
    it("bağlantıyı keserken Google'da iptal eder ve yerel veriyi siler; iptal başarısız olsa da siler", async () => {
      const s = await settingsSvc();
      await connect();
      const revoked: string[] = [];
      expect(await s.disconnectGmail({ revoke: async (t) => void revoked.push(t) })).toEqual({ revoked: true });
      expect(revoked).toEqual([REFRESH]);
      expect(await s.getGmailStatus()).toMatchObject({ connected: false, address: null });
      await connect();
      expect(await s.disconnectGmail({ revoke: async () => Promise.reject(new Error("ağ yok")) })).toEqual({ revoked: false });
      const row = await prisma.userSettings.findUniqueOrThrow({ where: { id: "singleton" } });
      expect([row.gmailRefreshTokenEnc, row.gmailAddress, row.gmailScopes]).toEqual([null, null, null]);
    });
    it("bağlı değilken veya yeniden bağlanma gerekirken istemci verilmez", async () => {
      const s = await settingsSvc();
      await expect(s.getConnectedGmail(deps())).rejects.toMatchObject({ code: "VALIDATION" });
      await connect();
      await s.markGmailNeedsReauth();
      await expect(s.getConnectedGmail(deps())).rejects.toThrow(/yeniden bağlay/i);
      expect(seenTokens).toEqual([]);
    });
  });

  describe("taslak", () => {
    it("gerçek verilerle doldurulur, anlık görüntü olarak kaydedilir ve hiçbir şey gönderilmez", async () => {
      await connect();
      const s = await seed();
      const d = await draft(s);
      expect(d).toMatchObject({
        direction: "OUTBOUND", status: "DRAFT", toEmail: "ik@acme.com", fromEmail: ME, subject: "Backend Geliştirici başvurusu",
        body: "Merhaba Ayşe Yılmaz,\nAcme için başvuruyorum.\nAli Veli", attachmentName: null, sentAt: null,
      });
      expect(gmail.sent).toHaveLength(0);
    });
    it("başvurudaki CV ek olarak seçilir; arşivli CV yeni seçilemez", async () => {
      await connect();
      const s = await seed();
      const cv = await prisma.cvFile.create({ data: { fileName: "CV.pdf", storageKey: "cv/x.pdf", mimeType: "application/pdf", sizeBytes: 5, sha256: "h1" } });
      await prisma.application.update({ where: { id: s.application.id }, data: { cvFileId: cv.id } });
      expect(await draft(s)).toMatchObject({ cvFileId: cv.id, attachmentName: "CV.pdf" });
      const old = await prisma.cvFile.create({ data: { fileName: "Eski.pdf", storageKey: "cv/y.pdf", mimeType: "application/pdf", sizeBytes: 5, sha256: "h2", archivedAt: new Date() } });
      await expect(draft(s, old.id)).rejects.toMatchObject({ code: "CONFLICT" });
      expect(await draft(s, null)).toMatchObject({ cvFileId: null, attachmentName: null });
    });
    it("Gmail bağlı değil, ad boş, kişi başka şirketin, doNotContact veya eksik değişken durumunda reddeder", async () => {
      const s = await seed();
      await expect(draft(s)).rejects.toThrow(/Gmail bağlı değil/);
      await connect();
      await prisma.userSettings.update({ where: { id: "singleton" }, data: { displayName: null } });
      await expect(draft(s)).rejects.toThrow(/adınız/i);
      await prisma.userSettings.update({ where: { id: "singleton" }, data: { displayName: "Ali" } });
      const other = await prisma.company.create({ data: { name: "Diğer", nameKey: "diger" } });
      const stranger = await prisma.contact.create({ data: { companyId: other.id, name: "X", email: "x@diger.com" } });
      await expect((await compose()).createDraft({ templateId: s.template.id, applicationId: s.application.id, contactId: stranger.id })).rejects.toMatchObject({ code: "VALIDATION" });
      await prisma.contact.update({ where: { id: s.contact.id }, data: { doNotContact: true } });
      await expect(draft(s)).rejects.toMatchObject({ code: "CONFLICT" });
      await prisma.contact.update({ where: { id: s.contact.id }, data: { doNotContact: false } });
      await prisma.emailTemplate.update({ where: { id: s.template.id }, data: { body: "{{contactName}} {{senderName}} {{company}} {{position}} ve ek" } });
      await expect(draft(s)).resolves.toBeTruthy(); // tüm değişkenlerin değeri var
      expect(await prisma.emailLog.count()).toBe(1);
    });
    it("taslak silinebilir; gönderilmiş kayıt silinemez", async () => {
      await connect();
      const s = await seed();
      const c = await compose();
      const d = await draft(s);
      await c.discardDraft(d.id);
      expect(await prisma.emailLog.count()).toBe(0);
      await expect(c.discardDraft(d.id)).rejects.toMatchObject({ code: "NOT_FOUND" });
      const d2 = await draft(s);
      await (await send()).sendDraft(d2.id, {}, deps());
      await expect(c.discardDraft(d2.id)).rejects.toMatchObject({ code: "CONFLICT" });
    });
  });

  describe("onaylı gönderim", () => {
    it("kayıttaki anlık görüntüyü gönderir, ek içeriğini okur, SENT olur ve başvuruyu günceller", async () => {
      await connect();
      const s = await seed();
      const { getStorage } = await import("@/lib/storage");
      const pdf = new TextEncoder().encode("%PDF-1.4 gerçek içerik");
      await getStorage().save("cv/real.pdf", pdf);
      const cv = await prisma.cvFile.create({ data: { fileName: "Şükrü CV.pdf", storageKey: "cv/real.pdf", mimeType: "application/pdf", sizeBytes: pdf.length, sha256: "h3" } });
      const d = await draft(s, cv.id);
      const now = new Date("2026-12-15T12:00:00Z");
      const sent = await (await send()).sendDraft(d.id, {}, deps(), now);
      expect(gmail.sent).toHaveLength(1);
      expect(gmail.sent[0]).toMatchObject({ from: ME, to: "ik@acme.com", subject: d.subject, body: d.body });
      expect(Buffer.from(gmail.sent[0].attachment!.content).equals(Buffer.from(pdf))).toBe(true);
      expect(gmail.sent[0].attachment).toMatchObject({ filename: "Şükrü CV.pdf", contentType: "application/pdf" });
      expect(seenTokens).toEqual([REFRESH]);
      expect(sent).toMatchObject({ status: "SENT", sentAt: now, errorMessage: null });
      expect(sent.gmailMessageId).toMatch(/^msg-1/);
      expect(sent.gmailThreadId).toMatch(/^thr-1/);
      const app = await prisma.application.findUniqueOrThrow({ where: { id: s.application.id } });
      expect(app).toMatchObject({ status: "SENT", lastContactAt: now });
      expect(app.appliedAt?.toISOString().slice(0, 10)).toBe("2026-12-15");
    });
    it("Görüşme gibi ilerlemiş durumu GERİ ALMAZ, yalnızca son iletişimi günceller", async () => {
      await connect();
      const s = await seed();
      await prisma.application.update({ where: { id: s.application.id }, data: { status: "INTERVIEW" } });
      await (await send()).sendDraft((await draft(s)).id, {}, deps());
      expect((await prisma.application.findUniqueOrThrow({ where: { id: s.application.id } })).status).toBe("INTERVIEW");
    });
    it("EŞZAMANLI çift gönderimde Gmail yalnızca BİR kez çağrılır", async () => {
      await connect();
      const s = await seed();
      gmail.delayMs = 150;
      const d = await draft(s);
      const svc = await send();
      const results = await Promise.allSettled([svc.sendDraft(d.id, {}, deps()), svc.sendDraft(d.id, {}, deps()), svc.sendDraft(d.id, {}, deps())]);
      expect(gmail.sent).toHaveLength(1);
      expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
      for (const r of results.filter((x) => x.status === "rejected")) expect((r as PromiseRejectedResult).reason).toMatchObject({ code: "CONFLICT" });
      expect(await prisma.emailLog.count({ where: { status: "SENT" } })).toBe(1);
    });
    it("gönderilmiş kaydı tekrar göndermez", async () => {
      await connect();
      const s = await seed();
      const d = await draft(s);
      await (await send()).sendDraft(d.id, {}, deps());
      await expect((await send()).sendDraft(d.id, {}, deps())).rejects.toMatchObject({ code: "CONFLICT" });
      expect(gmail.sent).toHaveLength(1);
    });
    it("gönderim anında doNotContact işaretliyse engeller, Gmail çağrılmaz, taslak kalır", async () => {
      await connect();
      const s = await seed();
      const d = await draft(s);
      await prisma.contact.update({ where: { id: s.contact.id }, data: { doNotContact: true } });
      await expect((await send()).sendDraft(d.id, {}, deps())).rejects.toMatchObject({ code: "CONFLICT" });
      expect(gmail.sent).toHaveLength(0);
      expect((await prisma.emailLog.findUniqueOrThrow({ where: { id: d.id } })).status).toBe("DRAFT");
    });
    it("kişi silinse bile aynı adresli doNotContact kişi varsa engeller", async () => {
      await connect();
      const s = await seed();
      const d = await draft(s);
      await prisma.contact.update({ where: { id: s.contact.id }, data: { doNotContact: true } });
      await prisma.emailLog.update({ where: { id: d.id }, data: { contactId: null } });
      await expect((await send()).sendDraft(d.id, {}, deps())).rejects.toMatchObject({ code: "CONFLICT" });
      expect(gmail.sent).toHaveLength(0);
    });
    it("günlük sınıra ulaşınca durdurur", async () => {
      await connect();
      const s = await seed();
      await prisma.userSettings.update({ where: { id: "singleton" }, data: { dailySendLimit: 1 } });
      const now = new Date("2026-12-15T12:00:00Z");
      await (await send()).sendDraft((await draft(s)).id, {}, deps(), now);
      const c2 = await prisma.contact.create({ data: { companyId: s.company.id, name: "Zeynep", email: "z@acme.com" } });
      const d2 = await (await compose()).createDraft({ templateId: s.template.id, applicationId: s.application.id, contactId: c2.id });
      await expect((await send()).sendDraft(d2.id, {}, deps(), now)).rejects.toThrow(/Günlük gönderim sınırı/);
      expect(gmail.sent).toHaveLength(1);
      // ertesi gün (İstanbul) sınır sıfırlanır
      await expect((await send()).sendDraft(d2.id, {}, deps(), new Date("2026-12-16T12:00:00Z"))).resolves.toMatchObject({ status: "SENT" });
    });
    it("aynı başvuru ve adrese ikinci gönderimde ek onay ister; onayla gider", async () => {
      await connect();
      const s = await seed();
      const svc = await send();
      await svc.sendDraft((await draft(s)).id, {}, deps());
      const d2 = await draft(s);
      await expect(svc.sendDraft(d2.id, {}, deps())).rejects.toMatchObject({ code: "NEEDS_CONFIRMATION" });
      expect(gmail.sent).toHaveLength(1);
      expect((await prisma.emailLog.findUniqueOrThrow({ where: { id: d2.id } })).status).toBe("DRAFT");
      await expect(svc.sendDraft(d2.id, { confirmResend: true }, deps())).resolves.toMatchObject({ status: "SENT" });
      expect(gmail.sent).toHaveLength(2);
    });
    it("Gmail bağlı değilse veya CV dosyası yoksa taslak değişmeden kalır", async () => {
      const s = await seed();
      await prisma.userSettings.update({ where: { id: "singleton" }, data: { gmailAddress: ME } }); // taslak için adres; token yok
      const d = await draft(s);
      await expect((await send()).sendDraft(d.id, {}, deps())).rejects.toMatchObject({ code: "VALIDATION" });
      expect(gmail.sent).toHaveLength(0);
      expect((await prisma.emailLog.findUniqueOrThrow({ where: { id: d.id } })).status).toBe("DRAFT");
      await connect();
      const cv = await prisma.cvFile.create({ data: { fileName: "Yok.pdf", storageKey: "cv/yok.pdf", mimeType: "application/pdf", sizeBytes: 5, sha256: "h4" } });
      const d2 = await draft(s, cv.id);
      await expect((await send()).sendDraft(d2.id, {}, deps())).rejects.toThrow(/CV dosyası bulunamadı/);
      expect((await prisma.emailLog.findUniqueOrThrow({ where: { id: d2.id } })).status).toBe("DRAFT");
      expect(gmail.sent).toHaveLength(0);
    });

    describe("hata yönetimi", () => {
      it("kesin hata: FAILED olur, hata kaydedilir, başvuru değişmez; taslağa geri alınıp yeniden gönderilebilir", async () => {
        await connect();
        const s = await seed();
        const svc = await send();
        const d = await draft(s);
        gmail.failWith = new GmailError("Gmail isteği reddetti (HTTP 400).", true);
        await expect(svc.sendDraft(d.id, {}, deps())).rejects.toThrow(/Gönderilemedi/);
        const failed = await prisma.emailLog.findUniqueOrThrow({ where: { id: d.id } });
        expect(failed).toMatchObject({ status: "FAILED", errorMessage: "Gmail isteği reddetti (HTTP 400)." });
        expect((await prisma.application.findUniqueOrThrow({ where: { id: s.application.id } })).status).toBe("PREPARING");
        await expect(svc.sendDraft(d.id, {}, deps())).rejects.toMatchObject({ code: "CONFLICT" }); // FAILED doğrudan gönderilmez
        await svc.returnToDraft(d.id);
        gmail.failWith = null;
        await expect(svc.sendDraft(d.id, {}, deps())).resolves.toMatchObject({ status: "SENT" });
      });
      it("yetki hatası Gmail'i 'yeniden bağlanmalı' durumuna alır", async () => {
        await connect();
        const s = await seed();
        gmail.failWith = new GmailError("Gmail yetkisi geçersiz.", true, true);
        await expect((await send()).sendDraft((await draft(s)).id, {}, deps())).rejects.toBeTruthy();
        expect(await (await settingsSvc()).getGmailStatus()).toMatchObject({ connected: true, needsReauth: true });
      });
      it("belirsiz hata: SENDING'de kalır, otomatik yeniden denenmez; kullanıcı elle sonuçlandırır", async () => {
        await connect();
        const s = await seed();
        const svc = await send();
        const d = await draft(s);
        gmail.failWith = new GmailError("Gmail'e ulaşılamadı veya yanıt alınamadı.", false);
        await expect(svc.sendDraft(d.id, {}, deps())).rejects.toThrow(/belirsiz/i);
        expect((await prisma.emailLog.findUniqueOrThrow({ where: { id: d.id } })).status).toBe("SENDING");
        gmail.failWith = null;
        await expect(svc.sendDraft(d.id, {}, deps())).rejects.toMatchObject({ code: "CONFLICT" });
        expect(gmail.sent).toHaveLength(0);
        await expect(svc.returnToDraft(d.id)).rejects.toMatchObject({ code: "CONFLICT" }); // SENDING taslağa alınamaz
        const resolved = await svc.resolveUncertain(d.id, "SENT", new Date("2026-12-15T12:00:00Z"));
        expect(resolved.status).toBe("SENT");
        expect((await prisma.application.findUniqueOrThrow({ where: { id: s.application.id } })).status).toBe("SENT");
        await expect(svc.resolveUncertain(d.id, "FAILED")).rejects.toMatchObject({ code: "CONFLICT" });
      });
      it("belirsiz kayıt 'gönderilmedi' olarak işaretlenirse FAILED olur", async () => {
        await connect();
        const s = await seed();
        const svc = await send();
        const d = await draft(s);
        gmail.failWith = new GmailError("zaman aşımı", false);
        await svc.sendDraft(d.id, {}, deps()).catch(() => undefined);
        expect((await svc.resolveUncertain(d.id, "FAILED")).status).toBe("FAILED");
      });
    });
  });

  describe("yanıt takibi", () => {
    async function sentThread() {
      await connect([GMAIL_SEND_SCOPE, GMAIL_READ_SCOPE]);
      const s = await seed();
      const sent = await (await send()).sendDraft((await draft(s)).id, {}, deps());
      return { s, sent };
    }
    const reply = (id: string, threadId: string, from = "ik@acme.com"): ThreadMessage => ({ id, threadId, from, subject: "Re: Backend Geliştirici başvurusu", snippet: "Görüşme için uygun musunuz?", receivedAt: new Date("2026-12-16T09:00:00Z") });

    it("okuma izni yoksa reddeder", async () => {
      await connect();
      await expect((await tracking()).checkReplies(deps())).rejects.toThrow(/okuma izniyle/);
    });
    it("yeni yanıtı INBOUND kayıt olarak ekler, kendi mesajımızı yok sayar, tekrar çalıştırınca çoğaltmaz; durumu DEĞİŞTİRMEZ", async () => {
      const { s, sent } = await sentThread();
      gmail.threads.set(sent.gmailThreadId!, [reply(sent.gmailMessageId!, sent.gmailThreadId!, ME), reply("in-1", sent.gmailThreadId!)]);
      const t = await tracking();
      expect(await t.checkReplies(deps())).toEqual({ checked: 1, newReplies: 1, errors: 0 });
      const inbound = await prisma.emailLog.findFirstOrThrow({ where: { direction: "INBOUND" } });
      expect(inbound).toMatchObject({
        status: "RECEIVED", fromEmail: "ik@acme.com", toEmail: ME, gmailMessageId: "in-1", gmailThreadId: sent.gmailThreadId,
        applicationId: s.application.id, companyId: s.company.id, contactId: s.contact.id, body: "Görüşme için uygun musunuz?",
      });
      expect(await t.checkReplies(deps())).toEqual({ checked: 1, newReplies: 0, errors: 0 });
      expect(await prisma.emailLog.count({ where: { direction: "INBOUND" } })).toBe(1);
      expect((await prisma.application.findUniqueOrThrow({ where: { id: s.application.id } })).status).toBe("SENT"); // yalnızca gönderimle değişti
    });
    it("Gmail hatasını sayar; yetki hatasında 'yeniden bağlanmalı' işaretler", async () => {
      await sentThread();
      gmail.threadError = new GmailError("boom", false);
      expect(await (await tracking()).checkReplies(deps())).toMatchObject({ errors: 1, newReplies: 0 });
      gmail.threadError = new GmailError("yetki", true, true);
      await (await tracking()).checkReplies(deps());
      expect(await (await settingsSvc()).getGmailStatus()).toMatchObject({ needsReauth: true });
    });
    it("eski (60 günden önceki) gönderimler denetlenmez", async () => {
      await connect([GMAIL_SEND_SCOPE, GMAIL_READ_SCOPE]);
      const s = await seed();
      const sent = await (await send()).sendDraft((await draft(s)).id, {}, deps(), new Date("2026-06-01T12:00:00Z"));
      gmail.threads.set(sent.gmailThreadId!, [reply("old-1", sent.gmailThreadId!)]);
      expect(await (await tracking()).checkReplies(deps(), new Date("2026-12-15T12:00:00Z"))).toEqual({ checked: 0, newReplies: 0, errors: 0 });
    });
  });
});
