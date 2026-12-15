import type { Metadata } from "next";
import { Brand } from "@/components/layout/brand";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Giriş" };

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="w-full max-w-sm space-y-6 rounded-xl border bg-card p-6 text-card-foreground shadow-sm">
        <div className="space-y-2">
          <Brand />
          <p className="text-sm text-muted-foreground">Devam etmek için parolanızı girin.</p>
        </div>
        <LoginForm />
      </div>
    </main>
  );
}
