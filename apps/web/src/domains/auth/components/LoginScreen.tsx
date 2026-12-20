import { AUTH, ROUTES } from "@/shared/config";

import { AuthFrame } from "./AuthFrame";
import { DemoEntry } from "./DemoEntry";
import { LoginForm } from "./LoginForm";

/** `/login` (AUTH). 이미 로그인했으면 proxy가 `/dashboard`로 보내요 */
export function LoginScreen() {
  return (
    <AuthFrame
      title={AUTH.login.title}
      description={AUTH.login.sub}
      footer={{
        question: AUTH.login.toSignupQuestion,
        label: AUTH.login.toSignup,
        href: ROUTES.signup,
      }}
    >
      <LoginForm />
      <DemoEntry />
    </AuthFrame>
  );
}
