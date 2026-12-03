"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { loginSchema, type LoginInput } from "@/features/auth/schema";
import { loginAction } from "@/features/auth/actions";
import { vi } from "@/i18n/vi";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export function LoginForm() {
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: "",
      password: "",
    },
  });

  const onSubmit = async (values: LoginInput) => {
    setServerError(null);
    const res = await loginAction(values);
    if (!res.ok) {
      setServerError(res.message);
    }
  };

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="email">{vi.auth.emailLabel}</Label>
        <Input
          id="email"
          type="email"
          autoComplete="email"
          aria-invalid={Boolean(form.formState.errors.email)}
          className="h-10 rounded-xl bg-card"
          placeholder={vi.auth.emailPlaceholder}
          {...form.register("email")}
        />
        {form.formState.errors.email && (
          <p className="text-xs text-destructive">
            {form.formState.errors.email.message}
          </p>
        )}
      </div>

      <div className="space-y-1.5">
        <Label htmlFor="password">{vi.auth.passwordLabel}</Label>
        <Input
          id="password"
          type="password"
          autoComplete="current-password"
          aria-invalid={Boolean(form.formState.errors.password)}
          className="h-10 rounded-xl bg-card"
          placeholder={vi.auth.passwordPlaceholder}
          {...form.register("password")}
        />
        {form.formState.errors.password && (
          <p className="text-xs text-destructive">
            {form.formState.errors.password.message}
          </p>
        )}
      </div>

      {serverError && (
        <div
          role="alert"
          className="rounded-xl border border-destructive/40 bg-destructive/10 px-3.5 py-2.5 text-xs font-medium text-destructive"
        >
          {serverError}
        </div>
      )}

      <Button
        type="submit"
        className="h-10 w-full rounded-xl font-semibold shadow-2xs"
        disabled={form.formState.isSubmitting}
      >
        {form.formState.isSubmitting ? vi.auth.submitting : vi.auth.submit}
      </Button>

      <p className="text-center text-xs leading-relaxed text-muted-foreground">
        {vi.auth.signupClosedNotice}
      </p>
    </form>
  );
}