import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import { RedirectSignedIn } from "@/components/auth-gate";
import { AuthFrame, AuthWidgetFallback } from "@/components/auth-frame";

export default function SignInPage() {
  return (
    <AuthFrame
      title="Sign in to Pulsr"
      description="Private tracker for sleep, calories, water and training."
    >
      <Suspense fallback={<AuthWidgetFallback />}>
        <RedirectSignedIn>
          <SignIn fallbackRedirectUrl="/" signUpUrl="/sign-up" />
        </RedirectSignedIn>
      </Suspense>
    </AuthFrame>
  );
}
