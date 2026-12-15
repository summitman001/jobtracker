/**
 * CV dosyası doğrulaması. Saf fonksiyonlar: hem tarayıcıda (hızlı geri bildirim) hem sunucuda (asıl güvenlik) kullanılır.
 * İstemci denetimi yalnızca UX içindir; sunucu her zaman yeniden doğrular.
 */

export const PDF_MIME = "application/pdf";
const MAX_NAME_BASE = 120;

export type CvMeta = { name: string; type: string; size: number };

/** Geçersizse Türkçe hata mesajı, geçerliyse null döner. */
export function checkCvMeta(meta: CvMeta, maxBytes: number): string | null {
  if (!/\.pdf$/i.test(meta.name)) return "Yalnızca PDF (.pdf) dosyaları yüklenebilir.";
  if (meta.type !== PDF_MIME) return "Dosya türü PDF olmalı.";
  if (meta.size <= 0) return "Dosya boş.";
  if (meta.size > maxBytes) return `Dosya çok büyük. En fazla ${formatBytes(maxBytes)} yüklenebilir.`;
  return null;
}

/** Dosya içeriği gerçekten PDF imzasıyla (%PDF-) başlamalı; uzantı ve MIME tek başına güvenilmez. */
export function checkPdfSignature(bytes: Uint8Array): boolean {
  const sig = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
  return bytes.length >= sig.length && sig.every((b, i) => bytes[i] === b);
}

/**
 * Kullanıcının verdiği adı güvenli bir görünen ada çevirir: yol bölümleri, kontrol karakterleri ve
 * dosya sistemi için tehlikeli karakterler atılır. Bu ad diskte KULLANILMAZ (diskte rastgele anahtar var).
 */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "";
  const withoutExt = base.replace(/\.pdf$/i, "");
  const cleaned = withoutExt
    .normalize("NFC")
    .replace(/[\u0000-\u001f\u007f<>:"|?*\u202a-\u202e\u2066-\u2069]/g, "")
    .replace(/\s+/g, " ")
    .replace(/^[.\s]+/, "")
    .trim()
    .slice(0, MAX_NAME_BASE)
    .trim();
  return `${cleaned || "cv"}.pdf`;
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, "")} MB`;
}
