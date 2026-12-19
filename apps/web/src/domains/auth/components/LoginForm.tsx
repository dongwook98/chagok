"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { LoginInputSchema } from "@chagok/contracts";

import { AUTH, ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";

import { useLogin } from "../api/use-login";
import { useInitialEmailFocus } from "../hooks/use-initial-email-focus";
import { authErrorMessage } from "../model/auth-error";
import { AuthTextField } from "./AuthTextField";
import { FormAlert } from "./FormAlert";
import { PasswordField } from "./PasswordField";

/**
 * 로그인 폼 (AUTH 2·4·5). 검증은 blur·제출 때(`onTouched`), 제출 실패 시 첫 오류 필드로 포커스.
 * 로그인 실패면 상단 알림을 띄우고 비밀번호만 비운 뒤 비밀번호로 포커스해요 (이메일은 유지).
 * 제출 중에는 필드를 `readOnly`로 둬요 — `disabled`면 실패 직후 포커스를 옮길 수 없어서요.
 */
export function LoginForm() {
  const router = useRouter();
  const login = useLogin();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setFocus,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(LoginInputSchema),
    defaultValues: { email: "", password: "" },
    mode: "onTouched",
  });
  // 성공 뒤 화면이 바뀔 때까지도 로딩으로 둬요 (중복 제출 방지)
  const busy = login.isPending || login.isSuccess;

  useInitialEmailFocus(() => setFocus("email"));

  const onSubmit = handleSubmit((input) => {
    if (busy) return;
    setFormError(null);
    login.mutate(input, {
      onSuccess: () => router.replace(ROUTES.dashboard),
      onError: (error) => {
        setFormError(authErrorMessage(error));
        setValue("password", "");
        setFocus("password");
      },
    });
  });

  return (
    <form noValidate onSubmit={onSubmit} className="flex flex-col gap-5">
      {formError ? <FormAlert message={formError} /> : null}
      <AuthTextField
        label={AUTH.field.email}
        type="email"
        inputMode="email"
        autoComplete="email"
        autoCapitalize="none"
        spellCheck={false}
        placeholder={AUTH.field.emailPlaceholder}
        readOnly={busy}
        error={errors.email?.message}
        {...register("email")}
      />
      <PasswordField
        label={AUTH.field.password}
        autoComplete="current-password"
        readOnly={busy}
        error={errors.password?.message}
        {...register("password")}
      />
      <Button type="submit" size="lg" loading={busy} className="mt-1 w-full">
        {AUTH.login.submit}
      </Button>
    </form>
  );
}
