/** Dosya depolama sözleşmesi. Yerel disk bugün, başka bir sürücü yarın aynı arayüzle takılabilir. */
export interface StorageProvider {
  /** Yeni dosya yazar. Anahtar zaten varsa StorageConflictError fırlatır (üzerine yazmaz). */
  save(key: string, data: Uint8Array): Promise<void>;
  /** Dosya içeriğini döndürür. Yoksa StorageNotFoundError fırlatır. */
  read(key: string): Promise<Buffer>;
  /** Dosyayı siler. Zaten yoksa sessizce başarılı sayılır (idempotent). */
  delete(key: string): Promise<void>;
}

export class StorageError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}
export class StorageInvalidKeyError extends StorageError {}
export class StorageNotFoundError extends StorageError {}
export class StorageConflictError extends StorageError {}
