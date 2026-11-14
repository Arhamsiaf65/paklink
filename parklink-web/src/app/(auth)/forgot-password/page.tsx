"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Button, Form, Input } from "antd";
import { ArrowLeftOutlined } from "@ant-design/icons";
import { AuthHeader } from "@/components/auth/auth-header";
import { useResetPassword, useSendPasswordResetCode } from "@/hooks/use-auth-forms";
import { formatPakistaniMobile, pakistaniMobileRule, PHONE_PLACEHOLDER } from "@/lib/phone";

const OTP_LENGTH = 6;
const MIN_PASSWORD_LENGTH = 6;

interface PhoneStepValues {
  phoneNumber: string;
}

interface NewPasswordValues {
  otp: string;
  newPassword: string;
  confirmPassword: string;
}

/** Forgotten password: text a code to the account's phone, then set a new password with it. */
export default function ForgotPasswordPage() {
  const router = useRouter();
  const [phoneNumber, setPhoneNumber] = useState<string | null>(null);
  const sendCode = useSendPasswordResetCode();
  const reset = useResetPassword(() => router.push("/sign-in"));
  const step = phoneNumber ? 1 : 0;

  const requestCode = ({ phoneNumber: entered }: PhoneStepValues) => {
    sendCode.mutate(entered, { onSuccess: () => setPhoneNumber(entered) });
  };

  const submitNewPassword = ({ otp, newPassword }: NewPasswordValues) => {
    if (phoneNumber) reset.mutate({ phoneNumber, otp, newPassword });
  };

  return (
    <>
      <AuthHeader
        step={{ current: step + 1, total: 2 }}
        title={step === 0 ? "Reset password" : "Choose a new password"}
        subtitle={
          phoneNumber ? (
            <>
              Enter the {OTP_LENGTH}-digit code sent to <span className="font-semibold text-text">{formatPakistaniMobile(phoneNumber)}</span>
            </>
          ) : (
            "Enter your account's phone number and we'll text you a code."
          )
        }
      />

      {step === 0 ? (
        <Form<PhoneStepValues> name="forgot-password" layout="vertical" size="large" requiredMark={false} onFinish={requestCode}>
          <Form.Item
            label="Phone number"
            name="phoneNumber"
            rules={[{ required: true, message: "Enter your phone number." }, pakistaniMobileRule]}
          >
            <Input placeholder={PHONE_PLACEHOLDER} autoComplete="tel" inputMode="tel" />
          </Form.Item>
          <Button type="primary" htmlType="submit" block loading={sendCode.isPending} className="!mt-2">
            Send code
          </Button>
        </Form>
      ) : (
        <Form<NewPasswordValues> name="reset-password" layout="vertical" size="large" requiredMark={false} onFinish={submitNewPassword}>
          <Form.Item
            label="Code"
            name="otp"
            normalize={(value: string) => value.replace(/\D/g, "")}
            rules={[
              { required: true, message: "Enter the code from the SMS." },
              { len: OTP_LENGTH, message: `The code is ${OTP_LENGTH} digits.` },
            ]}
          >
            <Input
              maxLength={OTP_LENGTH}
              placeholder="••••••"
              inputMode="numeric"
              autoComplete="one-time-code"
            />
          </Form.Item>
          <Form.Item
            label="New password"
            name="newPassword"
            rules={[
              { required: true, message: "Choose a new password." },
              { min: MIN_PASSWORD_LENGTH, message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` },
            ]}
          >
            <Input.Password placeholder="New password" autoComplete="new-password" />
          </Form.Item>
          <Form.Item
            label="Confirm new password"
            name="confirmPassword"
            dependencies={["newPassword"]}
            rules={[
              { required: true, message: "Type the new password again." },
              ({ getFieldValue }) => ({
                validator: (_rule, value?: string) =>
                  !value || value === getFieldValue("newPassword") ? Promise.resolve() : Promise.reject(new Error("The passwords don't match.")),
              }),
            ]}
          >
            <Input.Password placeholder="Repeat new password" autoComplete="new-password" />
          </Form.Item>
          <div className="flex gap-3">
            <Button size="large" icon={<ArrowLeftOutlined />} onClick={() => setPhoneNumber(null)}>
              Back
            </Button>
            <Button type="primary" size="large" htmlType="submit" block loading={reset.isPending}>
              Update password
            </Button>
          </div>
          <p className="mt-6 text-center text-sm text-text-dim">
            Didn&apos;t get it?{" "}
            <Button type="link" size="small" className="!px-0" loading={sendCode.isPending} onClick={() => sendCode.mutate(phoneNumber ?? "")}>
              Send a new code
            </Button>
          </p>
        </Form>
      )}

      <p className="mt-8 text-center text-sm text-text-dim">
        Remembered it?{" "}
        <Link href="/sign-in" className="font-semibold !text-primary-text hover:underline">
          Sign in
        </Link>
      </p>
    </>
  );
}
