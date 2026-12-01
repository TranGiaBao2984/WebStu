import { Camera } from "lucide-react";
import { vi } from "@/i18n/vi";
import { LoginForm } from "@/components/auth/login-form";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-b from-[#e6f5fd]/80 via-background to-background p-4">
      <Card className="w-full max-w-md rounded-2xl border-border bg-white shadow-md">
        <CardHeader className="space-y-2.5 pt-7 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#0297DE] text-white shadow-sm">
            <Camera className="h-6 w-6" />
          </div>
          <CardTitle className="text-2xl font-bold tracking-tight text-foreground">
            {vi.auth.title}
          </CardTitle>
          <CardDescription>{vi.auth.subtitle}</CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-7">
          <LoginForm />
        </CardContent>
      </Card>
    </main>
  );
}
