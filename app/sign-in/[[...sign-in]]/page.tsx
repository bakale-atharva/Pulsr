import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { AuthFrame, AuthWidgetFallback } from "@/components/auth-frame";

export default function SignInPage() {
  return (
    <AuthFrame
      title="Sign in to Pulsr"
      description="Private tracker for sleep, calories, water and training."
    >
      <Suspense fallback={<AuthWidgetFallback />}>
        <SignIn fallbackRedirectUrl="/" signUpUrl="/sign-up" />
      </Suspense>
    </AuthFrame>
  );
}
