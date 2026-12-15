import { describe, expect, it } from "vitest";
import { checkCvMeta, checkPdfSignature, formatBytes, sanitizeFileName } from "./validate";

const MAX = 5 * 1024 * 1024;
const ok = { name: "cv.pdf", type: "application/pdf", size: 1000 };

describe("checkCvMeta", () => {
  it("geçerli PDF'i kabul eder (büyük/küçük harf uzantı dahil)", () => {
    expect(checkCvMeta(ok, MAX)).toBeNull();
    expect(checkCvMeta({ ...ok, name: "CV.PDF" }, MAX)).toBeNull();
  });
  it("PDF olmayan uzantıları reddeder", () => {
    for (const name of ["cv.exe", "cv.pdf.exe", "cv.docx", "cv", "cv.pdf.png", "pdf"]) {
      expect(checkCvMeta({ ...ok, name }, MAX), name).not.toBeNull();
    }
  });
  it("yanlış MIME türünü reddeder", () => {
    for (const type of ["", "text/html", "application/octet-stream", "image/png", "application/PDF "]) {
      expect(checkCvMeta({ ...ok, type }, MAX), type).not.toBeNull();
    }
  });
  it("boş ve sınırı aşan dosyayı reddeder, sınırdakini kabul eder", () => {
    expect(checkCvMeta({ ...ok, size: 0 }, MAX)).toMatch(/boş/);
    expect(checkCvMeta({ ...ok, size: MAX + 1 }, MAX)).toMatch(/çok büyük/);
    expect(checkCvMeta({ ...ok, size: MAX }, MAX)).toBeNull();
  });
});

describe("checkPdfSignature", () => {
  const bytes = (s: string) => new TextEncoder().encode(s);
  it("%PDF- ile başlayanı kabul eder", () => {
    expect(checkPdfSignature(bytes("%PDF-1.7\n..."))).toBe(true);
  });
  it("diğer her şeyi reddeder", () => {
    for (const s of ["", "%PDF", "<html>", "MZ\u0090\u0000", " %PDF-1.4", "PK\u0003\u0004"]) {
      expect(checkPdfSignature(bytes(s)), JSON.stringify(s)).toBe(false);
    }
  });
});

describe("sanitizeFileName", () => {
  it("yol bölümlerini atar (path traversal)", () => {
    expect(sanitizeFileName("../../etc/passwd.pdf")).toBe("passwd.pdf");
    expect(sanitizeFileName("C:\\Users\\x\\CV Ahmet.pdf")).toBe("CV Ahmet.pdf");
    expect(sanitizeFileName("..\\..\\evil.pdf")).toBe("evil.pdf");
  });
  it("tehlikeli ve kontrol karakterlerini temizler, Türkçe karakterleri korur", () => {
    expect(sanitizeFileName("Şükrü <Özçelik>: CV|?.pdf")).toBe("Şükrü Özçelik CV.pdf");
    expect(sanitizeFileName("a\u0000b\u202ec.pdf")).toBe("abc.pdf");
  });
  it("gizli dosya adı ve boş sonucu düzeltir", () => {
    expect(sanitizeFileName(".hidden.pdf")).toBe("hidden.pdf");
    expect(sanitizeFileName("...pdf")).toBe("cv.pdf");
    expect(sanitizeFileName("   .pdf")).toBe("cv.pdf");
  });
  it("çok uzun adı kısaltır ve her zaman .pdf ile biter", () => {
    const r = sanitizeFileName(`${"a".repeat(500)}.pdf`);
    expect(r.length).toBeLessThanOrEqual(124);
    expect(r.endsWith(".pdf")).toBe(true);
  });
});

describe("formatBytes", () => {
  it("okunur biçim verir", () => {
    expect([formatBytes(500), formatBytes(2048), formatBytes(5 * 1024 * 1024), formatBytes(1.5 * 1024 * 1024)]).toEqual(["500 B", "2 KB", "5 MB", "1.5 MB"]);
  });
});
