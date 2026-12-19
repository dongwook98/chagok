"use client";

import { Eye, EyeOff } from "lucide-react";
import { type ComponentProps, useState } from "react";

import { AUTH } from "@/shared/config";

import { AuthTextField } from "./AuthTextField";

type PasswordFieldProps = Omit<ComponentProps<typeof AuthTextField>, "type" | "trailing">;

/** 비밀번호 + 보기 토글 (`aria-pressed`, 동적 `aria-label`). 토글은 입력 바로 다음 포커스예요 (AUTH 5) */
export function PasswordField(props: PasswordFieldProps) {
  const [visible, setVisible] = useState(false);
  const Icon = visible ? EyeOff : Eye;
  return (
    <AuthTextField
      {...props}
      type={visible ? "text" : "password"}
      trailing={
        <button
          type="button"
          aria-pressed={visible}
          aria-label={visible ? AUTH.hidePassword : AUTH.showPassword}
          onClick={() => setVisible((value) => !value)}
          className="duration-fast flex size-12 items-center justify-center rounded-control text-text-sub transition-colors ease-standard hover:text-text focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary"
        >
          <Icon className="size-5" aria-hidden="true" />
        </button>
      }
    />
  );
}
