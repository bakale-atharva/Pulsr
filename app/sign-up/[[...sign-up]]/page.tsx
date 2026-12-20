import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { AuthFrame, AuthWidgetFallback } from "@/components/auth-frame";

export default function SignUpPage() {
  return (
    <AuthFrame
      title="Create your account"
      description="Private tracker for sleep, calories, water and training. Your entries stay yours."
    >
      <Suspense fallback={<AuthWidgetFallback />}>
        <SignUp fallbackRedirectUrl="/" signInUrl="/sign-in" />
      </Suspense>
    </AuthFrame>
  );
}
