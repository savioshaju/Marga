"use client";

import { PageFrame } from "@/components/PageFrame";
import { AuthCard } from "@/components/account/AuthCard";
import s from "@/components/account/Auth.module.css";

export default function SignupPage() {
  return (
    <PageFrame>
      <div className={s.standalone}>
        <AuthCard initialMode="signup" />
      </div>
    </PageFrame>
  );
}
