/** Servis katmanının fırlattığı, kullanıcıya gösterilebilir hatalar. */
export class AppError extends Error {
  constructor(
    message: string,
    public readonly code: "NOT_FOUND" | "CONFLICT" | "VALIDATION" | "UNAUTHORIZED" | "NEEDS_CONFIRMATION",
  ) {
    super(message);
    this.name = new.target.name;
  }
}
export class NotFoundError extends AppError {
  constructor(message = "Kayıt bulunamadı") {
    super(message, "NOT_FOUND");
  }
}
export class ConflictError extends AppError {
  constructor(message: string) {
    super(message, "CONFLICT");
  }
}

/** İşlem yapılabilir ama kullanıcının bilerek onaylaması gerekir (örn. olası tekrar kayıt). */
export class NeedsConfirmationError extends AppError {
  constructor(message: string) {
    super(message, "NEEDS_CONFIRMATION");
  }
}

/** Prisma hata kodunu (P2002 benzersiz, P2003 yabancı anahtar, P2025 kayıt yok) güvenle okur. */
export function prismaCode(err: unknown): string | undefined {
  if (typeof err === "object" && err !== null && "code" in err && typeof (err as { code: unknown }).code === "string") {
    return (err as { code: string }).code;
  }
  return undefined;
}
