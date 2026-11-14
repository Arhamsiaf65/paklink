"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Button, Form, Input } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { AuthHeader } from "@/components/auth/auth-header";
import { useSendSignUpCode, useVerifyAndSignUp } from "@/hooks/use-auth-forms";
import type { NewAccount } from "@/services/auth.service";
import { formatPakistaniMobile, pakistaniMobileRule, PHONE_PLACEHOLDER } from "@/lib/phone";

const OTP_LENGTH = 6;
const MIN_PASSWORD_LENGTH = 6;

function SignUpFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [account, setAccount] = useState<NewAccount | null>(null);
  const [otp, setOtp] = useState("");
  const [step, setStep] = useState<0 | 1>(0);

  // Organisers who came from "create an event" go straight to the event form.
  const destination = searchParams.get("intent") === "create_event" ? "/dashboard/events?action=create" : "/dashboard";
  const sendCode = useSendSignUpCode(() => setStep(1));
  const signUp = useVerifyAndSignUp(() => router.push(destination));

  const requestCode = (values: NewAccount) => {
    setAccount({ ...values, displayName: values.displayName.trim() });
    sendCode.mutate(values.phoneNumber);
  };

  return (
    <>
      <AuthHeader
        step={{ current: step + 1, total: 2 }}
        title={step === 0 ? "Create Account" : "Verify Phone"}
        subtitle={
          step === 0 ? (
            "Protect your car without sharing your number."
          ) : (
            <>
              Enter the {OTP_LENGTH}-digit code sent to{" "}
              <span className="font-semibold text-text">{account ? formatPakistaniMobile(account.phoneNumber) : ""}</span>
            </>
          )
        }
      />

      {step === 0 ? (
        <Form<NewAccount>
          name="signup"
          layout="vertical"
          size="large"
          requiredMark={false}
          initialValues={account ?? undefined}
          onFinish={requestCode}
        >
          <Form.Item
            label="Your name"
            name="displayName"
            rules={[
              { required: true, whitespace: true, message: "Enter your name." },
              { min: 2, message: "Use at least 2 characters." },
            ]}
          >
            <Input placeholder="John Doe" autoComplete="name" maxLength={60} />
          </Form.Item>
          <Form.Item
            label="Phone number"
            name="phoneNumber"
            rules={[
              { required: true, message: "Enter your phone number." },
              pakistaniMobileRule,
            ]}
            extra="We'll text you a 6-digit code."
          >
            <Input placeholder={PHONE_PLACEHOLDER} autoComplete="tel" inputMode="tel" />
          </Form.Item>
          <Form.Item
            label="Password"
            name="password"
            rules={[
              { required: true, message: "Choose a password." },
              { min: MIN_PASSWORD_LENGTH, message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` },
            ]}
          >
            <Input.Password placeholder="Create a password" autoComplete="new-password" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={sendCode.isPending} className="!mt-2">
            Continue
          </Button>
        </Form>
      ) : (
        <div className="space-y-6">
          <Input
            size="large"
            value={otp}
            onChange={(changeEvent) => setOtp(changeEvent.target.value.replace(/\D/g, ""))}
            maxLength={OTP_LENGTH}
            placeholder="••••••"
            inputMode="numeric"
            autoComplete="one-time-code"
            aria-label="Verification code"
            className="!py-3 !text-center !text-2xl !tracking-[0.5em]"
          />
          <div className="flex gap-3">
            <Button size="large" icon={<ArrowLeftOutlined />} onClick={() => setStep(0)}>
              Back
            </Button>
            <Button
              type="primary"
              size="large"
              block
              loading={signUp.isPending}
              disabled={otp.length !== OTP_LENGTH}
              onClick={() => account && signUp.mutate({ account, otp })}
            >
              Verify &amp; sign up
            </Button>
          </div>
          <p className="text-center text-sm text-text-dim">
            Didn&apos;t get it?{" "}
            <Button type="link" size="small" className="!px-0" loading={sendCode.isPending} onClick={() => account && sendCode.mutate(account.phoneNumber)}>
              Send a new code
            </Button>
          </p>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-text-dim">
        Already have an account?{" "}
        <Link href="/sign-in" className="font-semibold !text-primary-text hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}

export default function SignUpPage() {
  return (
    <Suspense fallback={null}>
      <SignUpFlow />
    </Suspense>
  );
}
