import { AUTH, ROUTES } from "@/shared/config";

import { AuthFrame } from "./AuthFrame";
import { SignupForm } from "./SignupForm";

/** `/signup` (AUTH). 가입하면 새 매장 빈 상태의 대시보드로 가요 */
export function SignupScreen() {
  return (
    <AuthFrame
      title={AUTH.signup.title}
      description={AUTH.signup.sub}
      footer={{
        question: AUTH.signup.toLoginQuestion,
        label: AUTH.signup.toLogin,
        href: ROUTES.login,
      }}
    >
      <SignupForm />
    </AuthFrame>
  );
}
