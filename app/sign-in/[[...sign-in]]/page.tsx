import { SignIn } from "@clerk/nextjs";
import { Suspense } from "react";

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center justify-center px-3 py-12">
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
