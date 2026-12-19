"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Controller, type DefaultValues, useForm } from "react-hook-form";

import { type SignupInput, SignupInputSchema } from "@chagok/contracts";

import { AUTH, ERR, ROUTES } from "@/shared/config";
import { Button } from "@/shared/ui";

import { useSignup } from "../api/use-signup";
import { useInitialEmailFocus } from "../hooks/use-initial-email-focus";
import { authErrorMessage, isEmailConflict } from "../model/auth-error";
import { AuthTextField } from "./AuthTextField";
import { BusinessTypeChips } from "./BusinessTypeChips";
import { FormAlert } from "./FormAlert";
import { PasswordField } from "./PasswordField";

/** 업종은 고르기 전에는 비어 있어요 (`DefaultValues`라 `undefined`를 받아요) */
const DEFAULT_VALUES: DefaultValues<SignupInput> = {
  email: "",
  password: "",
  storeName: "",
  businessType: undefined,
};

/**
 * 가입 폼 (AUTH 2·4·5): 이메일 → 비밀번호(+보기) → 매장 이름 → 업종 → 가입하기.
 * 이메일 중복(`CONFLICT`)은 이메일 필드 오류로, 서버·네트워크 오류는 상단 알림으로 보여줘요.
 */
export function SignupForm() {
  const router = useRouter();
  const signup = useSignup();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    control,
    handleSubmit,
    setFocus,
    setError,
    formState: { errors },
  } = useForm<SignupInput>({
    resolver: zodResolver(SignupInputSchema),
    defaultValues: DEFAULT_VALUES,
    mode: "onTouched",
  });
  const busy = signup.isPending || signup.isSuccess;

  useInitialEmailFocus(() => setFocus("email"));

  const onSubmit = handleSubmit((input) => {
    if (busy) return;
    setFormError(null);
    signup.mutate(input, {
      onSuccess: () => router.replace(ROUTES.dashboard),
      onError: (error) => {
        if (isEmailConflict(error)) {
          setError("email", { type: "server", message: ERR.CONFLICT_EMAIL }, { shouldFocus: true });
          return;
        }
        setFormError(authErrorMessage(error));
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
        hint={AUTH.field.passwordHint}
        autoComplete="new-password"
        readOnly={busy}
        error={errors.password?.message}
        {...register("password")}
      />
      <AuthTextField
        label={AUTH.field.storeName}
        autoComplete="organization"
        placeholder={AUTH.field.storeNamePlaceholder}
        readOnly={busy}
        error={errors.storeName?.message}
        {...register("storeName")}
      />
      <Controller
        control={control}
        name="businessType"
        render={({ field, fieldState }) => (
          <BusinessTypeChips
            ref={field.ref}
            value={field.value}
            onChange={field.onChange}
            onBlur={field.onBlur}
            readOnly={busy}
            error={fieldState.error?.message}
          />
        )}
      />
      <Button type="submit" size="lg" loading={busy} className="mt-1 w-full">
        {AUTH.signup.submit}
      </Button>
    </form>
  );
}
