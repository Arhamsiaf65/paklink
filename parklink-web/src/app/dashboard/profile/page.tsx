"use client";

import { useEffect } from "react";
import { Avatar, Button, Card, Col, Empty, Form, Input, Popconfirm, Row, Select, Skeleton, Switch } from "antd";
import { BellOutlined, DesktopOutlined, LockOutlined, MobileOutlined, MoonOutlined, UserOutlined } from "@ant-design/icons";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { useChangePassword, useProfile, useSignedInDevices, useSignOutDevice, useUpdateProfile, useUpdateQuietHours } from "@/hooks/use-profile";
import type { QuietHours, UserProfile } from "@/services/profile.service";
import { usePushNotifications } from "@/hooks/use-push-notifications";
import { formatDate, formatDateTime } from "@/lib/dates";
import { describeUserAgent } from "@/lib/user-agent";
import { formatPakistaniMobile } from "@/lib/phone";
import { initials } from "@/lib/utils";

const MIN_PASSWORD_LENGTH = 8;

/** Loopback addresses (local development) say nothing useful to the person reading the list. */
const LOOPBACK_ADDRESSES = new Set(["::1", "127.0.0.1", "::ffff:127.0.0.1"]);

interface PasswordFormValues {
  currentPassword: string;
  newPassword: string;
  confirmPassword: string;
}

function CardTitle({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-soft text-primary-text" aria-hidden="true">
        {icon}
      </span>
      {children}
    </span>
  );
}

const MINUTES_PER_DAY = 24 * 60;
const QUIET_HOURS_STEP_MINUTES = 30;
const DEFAULT_QUIET_HOURS: QuietHours = { start: 22 * 60, end: 7 * 60 };

/** "10:30 PM" for a minute of the day. */
const formatMinuteOfDay = (minute: number) => {
  const hour = Math.floor(minute / 60);
  return `${hour % 12 === 0 ? 12 : hour % 12}:${String(minute % 60).padStart(2, "0")} ${hour < 12 ? "AM" : "PM"}`;
};

const QUIET_HOURS_OPTIONS = Array.from({ length: MINUTES_PER_DAY / QUIET_HOURS_STEP_MINUTES }, (_, index) => {
  const minute = index * QUIET_HOURS_STEP_MINUTES;
  return { value: minute, label: formatMinuteOfDay(minute) };
});

/** Hours during which people who scan a sticker cannot call, only message. Saved as soon as it changes. */
function QuietHoursCard({ profile }: { profile: UserProfile | undefined }) {
  const updateQuietHours = useUpdateQuietHours();
  const quietHours: QuietHours | null =
    profile && profile.quietHoursStart !== null && profile.quietHoursEnd !== null ? { start: profile.quietHoursStart, end: profile.quietHoursEnd } : null;

  const changeTime = (field: keyof QuietHours, minute: number) => {
    if (!quietHours) return;
    const next = { ...quietHours, [field]: minute };
    if (next.start !== next.end) updateQuietHours.mutate(next);
  };

  return (
    <Card title={<CardTitle icon={<MoonOutlined />}>Quiet hours</CardTitle>}>
      <div className="flex items-center justify-between gap-4">
        <label htmlFor="quiet-hours-toggle" className="min-w-0 cursor-pointer">
          <span className="block font-medium text-text">No calls during quiet hours</span>
          <span className="block text-sm text-text-dim">
            Callers are asked to leave a message instead. Messages and emergency alerts still reach you. Times are in Pakistan time.
          </span>
        </label>
        <Switch
          id="quiet-hours-toggle"
          checked={quietHours !== null}
          disabled={!profile}
          loading={updateQuietHours.isPending}
          onChange={(checked) => updateQuietHours.mutate(checked ? DEFAULT_QUIET_HOURS : null)}
        />
      </div>
      {quietHours && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Select
            aria-label="Quiet hours start"
            className="w-36"
            value={quietHours.start}
            options={QUIET_HOURS_OPTIONS.filter((option) => option.value !== quietHours.end)}
            onChange={(minute) => changeTime("start", minute)}
            disabled={updateQuietHours.isPending}
          />
          <span className="text-text-dim">to</span>
          <Select
            aria-label="Quiet hours end"
            className="w-36"
            value={quietHours.end}
            options={QUIET_HOURS_OPTIONS.filter((option) => option.value !== quietHours.start)}
            onChange={(minute) => changeTime("end", minute)}
            disabled={updateQuietHours.isPending}
          />
        </div>
      )}
    </Card>
  );
}

function PasswordCard() {
  const [form] = Form.useForm<PasswordFormValues>();
  const changePassword = useChangePassword();

  const submit = async ({ currentPassword, newPassword }: PasswordFormValues) => {
    await changePassword.mutateAsync({ currentPassword, newPassword });
    form.resetFields();
  };

  return (
    <Card title={<CardTitle icon={<LockOutlined />}>Change password</CardTitle>}>
      <Form form={form} name="change-password" layout="vertical" onFinish={submit} className="max-w-md">
        <Form.Item name="currentPassword" label="Current password" rules={[{ required: true, message: "Enter your current password." }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label="New password"
          rules={[
            { required: true, message: "Choose a new password." },
            { min: MIN_PASSWORD_LENGTH, message: `Use at least ${MIN_PASSWORD_LENGTH} characters.` },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="Confirm new password"
          dependencies={["newPassword"]}
          rules={[
            { required: true, message: "Repeat the new password." },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || value === getFieldValue("newPassword") ? Promise.resolve() : Promise.reject(new Error("Passwords do not match.")),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={changePassword.isPending}>
          Update password
        </Button>
      </Form>
    </Card>
  );
}

function DevicesCard() {
  const { data: devices = [], isLoading } = useSignedInDevices();
  const signOutDevice = useSignOutDevice();

  return (
    <Card title={<CardTitle icon={<DesktopOutlined />}>Signed-in devices</CardTitle>}>
      {isLoading ? (
        <Skeleton active paragraph={{ rows: 2 }} />
      ) : devices.length === 0 ? (
        <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No other devices are signed in." />
      ) : (
        <ul className="divide-y divide-line -my-3">
          {devices.map((device) => {
            const { name, isMobile } = describeUserAgent(device.userAgent);
            return (
              <li key={device.id} className="flex items-center gap-4 py-3">
                <span className="text-xl text-text-dim" aria-hidden="true">
                  {isMobile ? <MobileOutlined /> : <DesktopOutlined />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-text">{name}</span>
                  <span className="block text-sm text-text-dim">
                    Last active {formatDateTime(device.lastUsedAt ?? device.createdAt)}
                    {device.ipAddress && !LOOPBACK_ADDRESSES.has(device.ipAddress) && ` · ${device.ipAddress}`}
                  </span>
                </span>
                <Popconfirm
                  title="Sign this device out?"
                  okText="Sign out"
                  okButtonProps={{ danger: true }}
                  onConfirm={() => signOutDevice.mutateAsync(device.id)}
                >
                  <Button danger size="small">
                    Sign out
                  </Button>
                </Popconfirm>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

export default function ProfilePage() {
  const { data: profile, isLoading, isError, refetch } = useProfile();
  const updateProfile = useUpdateProfile();
  const push = usePushNotifications();
  const [form] = Form.useForm<{ displayName: string }>();
  const displayName = Form.useWatch("displayName", form);

  useEffect(() => {
    if (profile) form.setFieldsValue({ displayName: profile.displayName });
  }, [form, profile]);

  return (
    <>
      <PageHeader
        breadcrumb={[{ title: "Account" }, { title: "Profile" }]}
        title="Profile & settings"
        subtitle="Your account details, notifications and password."
      />

      <div className="space-y-6">
        <Card styles={{ body: { padding: 24 } }}>
          {isError ? (
            <LoadFailed onRetry={() => refetch()} what="your profile" />
          ) : isLoading || !profile ? (
            <Skeleton active avatar paragraph={{ rows: 1 }} />
          ) : (
            <div className="flex flex-wrap items-center gap-x-10 gap-y-5">
              <div className="flex min-w-[220px] flex-1 items-center gap-4">
                <Avatar size={64} className="!bg-primary !text-xl !font-semibold shrink-0">
                  {initials(profile.displayName)}
                </Avatar>
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-bold text-text">{profile.displayName}</h2>
                  <p className="text-text-dim">@{profile.userName}</p>
                </div>
              </div>
              <dl className="flex flex-wrap gap-x-10 gap-y-3">
                <div>
                  <dt className="text-xs text-text-faint">Phone</dt>
                  <dd className="font-medium text-text">{formatPakistaniMobile(profile.phoneNumber)}</dd>
                </div>
                <div>
                  <dt className="text-xs text-text-faint">Member since</dt>
                  <dd className="font-medium text-text">{formatDate(profile.createdAt)}</dd>
                </div>
              </dl>
            </div>
          )}
        </Card>

        <Row gutter={[24, 24]} align="top">
          <Col xs={24} xl={12} className="space-y-6">
              <Card title={<CardTitle icon={<UserOutlined />}>Account details</CardTitle>}>
                <Form
                  form={form}
                  name="profile"
                  layout="vertical"
                  disabled={!profile}
                  onFinish={(values) => updateProfile.mutate({ displayName: values.displayName.trim() })}
                >
                  <Row gutter={16}>
                    <Col xs={24} md={12}>
                      <Form.Item name="displayName" label="Display name" rules={[{ required: true, whitespace: true, message: "Enter your name." }]}>
                        <Input maxLength={60} />
                      </Form.Item>
                    </Col>
                    <Col xs={24} md={12}>
                      <Form.Item label="Username" extra="Generated for you and cannot be changed.">
                        <Input value={profile?.userName} disabled />
                      </Form.Item>
                    </Col>
                  </Row>
                  <Button
                    type="primary"
                    htmlType="submit"
                    loading={updateProfile.isPending}
                    disabled={!profile || displayName?.trim() === profile.displayName}
                  >
                    Save changes
                  </Button>
                </Form>
              </Card>
              {push.status !== "unsupported" && (
                <Card title={<CardTitle icon={<BellOutlined />}>Notifications</CardTitle>}>
                  <div className="flex items-center justify-between gap-4">
                    <label htmlFor="push-toggle" className="min-w-0 cursor-pointer">
                      <span className="block font-medium text-text">Push notifications</span>
                      <span className="block text-sm text-text-dim">
                        {push.status === "blocked"
                          ? "Notifications are blocked for this site. Allow them in your browser's site settings to turn this on."
                          : "Get notified on this device when someone scans your sticker, messages or calls you, even when PakLink is closed."}
                      </span>
                    </label>
                    <Switch
                      id="push-toggle"
                      checked={push.status === "on"}
                      loading={push.loading || push.status === "checking"}
                      disabled={push.status === "blocked"}
                      onChange={(checked) => (checked ? push.enable() : push.disable())}
                    />
                  </div>
                </Card>
              )}
              <QuietHoursCard profile={profile} />
          </Col>
          <Col xs={24} xl={12} className="space-y-6">
            <PasswordCard />
            <DevicesCard />
          </Col>
        </Row>
      </div>
    </>
  );
}
