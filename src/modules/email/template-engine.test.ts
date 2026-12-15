import { describe, expect, it } from "vitest";
import { extractVariables, renderSubject, renderTemplate, renderText, TemplateError } from "./template-engine";

const V = { company: "Acme", position: "Backend Geliştirici", contactName: "Ayşe Yılmaz", senderName: "Ali Veli" };

describe("extractVariables", () => {
  it("kullanılan yer tutucuları tekrarsız ve boşluk toleransıyla bulur", () => {
    expect(extractVariables("{{company}} ve {{ company }} ile {{position}}")).toEqual(["company", "position"]);
    expect(extractVariables("yer tutucu yok")).toEqual([]);
  });
  it("bilinmeyen yer tutucuyu hata olarak bildirir", () => {
    const err = (() => { try { extractVariables("Merhaba {{firstName}} {{company}}"); } catch (e) { return e as TemplateError; } })();
    expect(err).toBeInstanceOf(TemplateError);
    expect(err?.kind).toBe("unknown");
    expect(err?.names).toEqual(["firstName"]);
  });
  it("büyük/küçük harfi ayırır, prototip adlarını kabul etmez", () => {
    for (const bad of ["{{Company}}", "{{constructor}}", "{{__proto__}}", "{{toString}}", "{{}}", "{{ }}", "{{company name}}"]) {
      expect(() => extractVariables(bad), bad).toThrow(TemplateError);
    }
  });
  it("kapanmamış veya fazla parantezleri sözdizimi hatası sayar", () => {
    for (const bad of ["{{company", "company}}", "{{{company}}", "{{company}}}", "{{ {{company}} }}"]) {
      expect(() => extractVariables(bad), bad).toThrow(TemplateError);
    }
  });
});

describe("renderText", () => {
  it("değişkenleri doldurur, Türkçe karakterleri korur", () => {
    expect(renderText("Sayın {{contactName}}, {{company}} şirketindeki {{position}} pozisyonu. {{senderName}}", V)).toBe(
      "Sayın Ayşe Yılmaz, Acme şirketindeki Backend Geliştirici pozisyonu. Ali Veli",
    );
    expect(renderText("{{company}}", { company: "ÇİĞDEM Şişli İğne Ğ" })).toBe("ÇİĞDEM Şişli İğne Ğ");
  });
  it("eksik, boş veya sadece boşluk olan değer hata verir (sessizce boş bırakmaz)", () => {
    for (const values of [{}, { company: "" }, { company: "   " }, { company: null }, { company: undefined }]) {
      const fn = () => renderText("Merhaba {{company}}", values);
      expect(fn).toThrow(TemplateError);
      try { fn(); } catch (e) { expect((e as TemplateError).kind).toBe("missing"); }
    }
  });
  it("kullanılmayan değişkenin eksikliği hata değildir", () => {
    expect(renderText("Merhaba {{company}}", { company: "Acme" })).toBe("Merhaba Acme");
  });
  it("değer içindeki {{...}} yeniden işlenmez (tek geçiş)", () => {
    expect(renderText("{{company}} / {{position}}", { company: "{{position}}", position: "P" })).toBe("{{position}} / P");
  });
  it("özel karakterleri ve HTML'i olduğu gibi (düz metin) bırakır, `$&` gibi dizileri yorumlamaz", () => {
    expect(renderText("{{company}}", { company: "<script>alert(1)</script> $& $1 \\" })).toBe("<script>alert(1)</script> $& $1 \\");
  });
  it("satır sonlarını ve şablondaki diğer metni korur", () => {
    expect(renderText("A\n\n{{company}}\nB", { company: "X" })).toBe("A\n\nX\nB");
  });
});

describe("renderSubject", () => {
  it("değerlerdeki satır sonlarını boşluğa çevirir (başlık enjeksiyonu)", () => {
    const s = renderSubject("{{position}} başvurusu", { position: "Dev\r\nBcc: kurban@x.com" });
    expect(s).toBe("Dev Bcc: kurban@x.com başvurusu");
    expect(s).not.toMatch(/[\r\n]/);
  });
  it("şablondaki fazla boşlukları sadeleştirir", () => {
    expect(renderSubject("  {{position}}   başvurusu ", { position: "Dev" })).toBe("Dev başvurusu");
  });
});

describe("renderTemplate", () => {
  it("konu ve gövdeyi birlikte doldurur; hata varsa hiçbirini döndürmez", () => {
    expect(renderTemplate({ subject: "{{position}} - {{company}}", body: "Merhaba {{contactName}}" }, V)).toEqual({ subject: "Backend Geliştirici - Acme", body: "Merhaba Ayşe Yılmaz" });
    expect(() => renderTemplate({ subject: "{{position}}", body: "{{contactName}}" }, { position: "P" })).toThrow(TemplateError);
    try {
      renderTemplate({ subject: "{{position}}", body: "{{contactName}} {{senderName}}" }, {});
    } catch (e) {
      expect((e as TemplateError).names).toEqual(["position", "contactName", "senderName"]); // konu + gövde birlikte raporlanır
    }
  });
});
