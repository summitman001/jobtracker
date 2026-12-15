import { NextResponse, type NextRequest } from "next/server";
import { isAuthenticated } from "@/lib/auth/server";
import { NotFoundError } from "@/lib/errors";
import { readCv } from "@/modules/cv";

export const dynamic = "force-dynamic";

/** CV indirme: yalnızca oturum açmış kullanıcıya; dosya hiçbir zaman herkese açık bir yoldan sunulmaz. */
export async function GET(_req: NextRequest, ctx: RouteContext<"/api/cv/[id]">) {
  if (!(await isAuthenticated())) return NextResponse.json({ error: "Yetkisiz" }, { status: 401 });
  const { id } = await ctx.params;
  try {
    const { cv, data } = await readCv(id);
    const ascii = cv.fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
    return new NextResponse(new Uint8Array(data), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Length": String(data.byteLength),
        "Content-Disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(cv.fileName)}`,
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    if (err instanceof NotFoundError) return NextResponse.json({ error: "Bulunamadı" }, { status: 404 });
    console.error("CV indirme hatası", err);
    return NextResponse.json({ error: "Beklenmeyen bir hata oluştu" }, { status: 500 });
  }
}
