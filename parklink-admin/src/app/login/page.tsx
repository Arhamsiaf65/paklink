"use client";

import { useRouter } from "next/navigation";
import { Button, ConfigProvider, Form, Input, type ThemeConfig } from "antd";
import { SafetyCertificateOutlined } from "@ant-design/icons";
import { BrandLogo } from "@/components/brand/brand-logo";
import { ThemeToggle } from "@/components/ui/theme-toggle";
import { useAdminLogin } from "@/hooks/use-admin-login";
import type { AdminCredentials } from "@/services/admin-auth.service";

/** Same tight form spacing as the web app's sign-in card. */
const LOGIN_FORM_THEME: ThemeConfig = {
  components: {
    Form: { verticalLabelPadding: "0 0 6px", labelHeight: 22, itemMarginBottom: 18, labelColor: "var(--text)" },
  },
};

/** Admin sign-in: one centred card on the brand's soft teal backdrop, matching the web app. */
export default function LoginPage() {
  const router = useRouter();
  const login = useAdminLogin(() => router.push("/"));

  return (
    <div className="relative flex min-h-screen flex-col overflow-hidden bg-paper text-text">
      <div className="auth-backdrop pointer-events-none absolute inset-0" aria-hidden="true" />
      <svg
        className="pointer-events-none absolute -right-24 top-0 hidden h-full w-[48%] text-brand-fill opacity-20 md:block"
        viewBox="0 0 400 600"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <path d="M400 40C250 120 150 300 120 600" fill="none" stroke="currentColor" strokeWidth="1" />
        <path d="M400 140C290 220 220 380 210 600" fill="none" stroke="currentColor" strokeWidth="1" opacity="0.6" />
      </svg>

      <header className="relative flex items-center justify-between px-5 py-5 md:px-8">
        <BrandLogo size={34} />
        <ThemeToggle />
      </header>

      <main className="relative flex flex-1 items-center justify-center px-4 py-8">
        <div className="w-full max-w-[420px] rounded-[28px] bg-card p-7 shadow-lg sm:p-10">
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.14em] text-primary-text">
            <SafetyCertificateOutlined aria-hidden="true" /> Platform admin
          </p>
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight text-text">PakLink Core</h1>
          <p className="mt-2 mb-8 text-text-dim">Sign in with your administrator account.</p>

          <ConfigProvider theme={LOGIN_FORM_THEME}>
            <Form<AdminCredentials> name="admin-login" layout="vertical" size="large" requiredMark={false} onFinish={(values) => login.mutate(values)}>
              <Form.Item
                name="email"
                label="Email"
                rules={[
                  { required: true, message: "Enter your email." },
                  { type: "email", message: "Enter a valid email address." },
                ]}
              >
                <Input placeholder="admin@paklink.com" autoComplete="username" autoCapitalize="none" spellCheck={false} />
              </Form.Item>
              <Form.Item name="password" label="Password" rules={[{ required: true, message: "Enter your password." }]} className="!mb-6">
                <Input.Password placeholder="••••••••" autoComplete="current-password" />
              </Form.Item>
              <Button type="primary" htmlType="submit" block loading={login.isPending}>
                Sign in
              </Button>
            </Form>
          </ConfigProvider>
        </div>
      </main>

      <footer className="relative pb-6 text-center text-sm text-text-faint">Authorised personnel only</footer>
    </div>
  );
}
