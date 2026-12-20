import { Suspense } from "react";
import { SignUp } from "@clerk/nextjs";
import { RedirectSignedIn } from "@/components/auth-gate";
import { AuthFrame, AuthWidgetFallback } from "@/components/auth-frame";

export default function SignUpPage() {
  return (
    <AuthFrame
      title="Create your account"
      description="Private tracker for sleep, calories, water and training. Your entries stay yours."
    >
      <Suspense fallback={<AuthWidgetFallback />}>
        <RedirectSignedIn>
          <SignUp fallbackRedirectUrl="/" signInUrl="/sign-in" />
        </RedirectSignedIn>
      </Suspense>
    </AuthFrame>
  );
}
