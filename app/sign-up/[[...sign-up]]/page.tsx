"use client";

import { SignUp } from "@clerk/nextjs";
import SignInPage from "@/app/sign-in/[[...sign-in]]/page";
import { DEMO_MODE } from "@/lib/config";

export default function SignUpPage() {
  if (DEMO_MODE) return <SignInPage />;
  return (
    <div className="flex justify-center py-6">
      <SignUp />
    </div>
  );
}
