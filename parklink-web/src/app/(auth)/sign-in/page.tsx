"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Form, Input } from "antd";
import { AuthHeader } from "@/components/auth/auth-header";
import { safeRedirectPath, useSignIn } from "@/hooks/use-auth-forms";
import type { Credentials } from "@/services/auth.service";

function SignInForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const signIn = useSignIn(() => router.push(safeRedirectPath(searchParams.get("redirect"))));

  return (
    <>
      <AuthHeader title="Welcome back" subtitle="Sign in to manage your vehicles and stickers." />

      <Form<Credentials> name="signin" layout="vertical" size="large" requiredMark={false} onFinish={(values) => signIn.mutate(values)}>
        <Form.Item
          label="Phone number or username"
          name="identifier"
          rules={[{ required: true, whitespace: true, message: "Enter your phone number or username." }]}
        >
          <Input placeholder="03001234567 or username" autoComplete="username" autoCapitalize="none" spellCheck={false} />
        </Form.Item>
        <Form.Item label="Password" name="password" rules={[{ required: true, message: "Enter your password." }]} className="!mb-3">
          <Input.Password placeholder="Enter your password" autoComplete="current-password" />
        </Form.Item>
        <div className="mb-6 text-right">
          <Link href="/forgot-password" className="text-sm font-medium !text-primary-text hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="primary" htmlType="submit" block loading={signIn.isPending}>
          Sign in
        </Button>
      </Form>

      <p className="mt-8 text-center text-sm text-text-dim">
        New to PakLink?{" "}
        <Link href="/sign-up" className="font-semibold !text-primary-text hover:underline">
          Create an account
        </Link>
      </p>
    </>
  );
}

export default function SignInPage() {
  return (
    <Suspense fallback={null}>
      <SignInForm />
    </Suspense>
  );
}
