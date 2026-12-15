/**
 * Şirket adından tekrar kontrolü için anahtar üretir: Unicode normalize, boşlukları sadeleştir, küçük harf.
 * Kasıtlı olarak locale'den bağımsız toLowerCase kullanılır ("IBM" ve "ibm" aynı sayılsın).
 * Sonuç, veritabanındaki CHECK kısıtını (nameKey = lower(btrim(nameKey))) sağlar.
 */
export function toNameKey(name: string): string {
  return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLowerCase();
}
