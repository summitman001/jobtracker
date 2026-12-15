import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticated } from "@/lib/auth/server";
import { exportSubject, privacyEmailSchema } from "@/modules/privacy";

export const dynamic = "force-dynamic";

/** KVKK dışa aktarma: yalnızca oturum açmış kullanıcıya, önbelleğe alınmaz, indirme olarak sunulur. */
export async function GET(req: NextRequest) {
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const parsed = privacyEmailSchema.safeParse({ email: req.nextUrl.searchParams.get("email") ?? "" });
  if (!parsed.success) return NextResponse.json({ error: "Geçerli bir e-posta adresi gerekli" }, { status: 400 });
  try {
    const data = await exportSubject(parsed.data.email);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="kisisel-veri-disa-aktarim.json"',
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error("Dışa aktarma hatası", err instanceof Error ? err.name : "bilinmiyor");
    return NextResponse.json({ error: "Beklenmeyen bir hata oluştu" }, { status: 500 });
  }
}
