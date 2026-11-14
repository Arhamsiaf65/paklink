"use client";

import { useState } from "react";
import { Button, Checkbox, Descriptions, Empty, Form, Input, Modal, Typography } from "antd";
import { CheckCircleOutlined, CloseOutlined, LogoutOutlined, SendOutlined } from "@ant-design/icons";
import { StatusTag } from "@/components/ui/status-tag";
import type { DeskStep } from "@/hooks/use-gate-desk";
import { formatDateTime } from "@/lib/dates";
import { PHONE_PLACEHOLDER, pakistaniMobileRule } from "@/lib/phone";

const RECOGNISED_REASON = {
  vip: "VIP registered by the organiser",
  pre_registered: "Registered ahead by the driver",
  paklink_owner: "PakLink member",
  known_driver: "Remembered driver",
} as const;

const CODE_LENGTH = 6;

interface GateEntryCardProps {
  step: DeskStep;
  busy: boolean;
  onSendCode: (phoneNumber: string, rememberDriver: boolean) => void;
  onSubmitCode: (code: string) => void;
  onAdmitRecognised: () => void;
  onAdmitWithoutCode: (reason: string) => void;
  onMarkExit: () => void;
  onCancel: () => void;
}

/** What security does next for the car at the gate, one screen per step. */
export function GateEntryCard({ step, busy, onSendCode, onSubmitCode, onAdmitRecognised, onAdmitWithoutCode, onMarkExit, onCancel }: GateEntryCardProps) {
  const [rememberDriver, setRememberDriver] = useState(false);

  switch (step.name) {
    case "idle":
      return <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="Point the camera at a number plate, or type it below." className="!my-6" />;

    case "checking":
      return <PlateHeading plate={step.plateNumber} note="Checking this car..." />;

    case "phone":
      return (
        <div>
          <PlateHeading plate={step.plateNumber} note="New car. Enter the driver's number; they will receive a code." />
          <Form layout="vertical" name="gate-phone" onFinish={({ phone }: { phone: string }) => onSendCode(phone.trim(), rememberDriver)}>
            <Form.Item
              name="phone"
              label="Driver's mobile number"
              rules={[{ required: true, whitespace: true, message: "Enter the driver's number." }, pakistaniMobileRule]}
            >
              <Input size="large" autoFocus inputMode="tel" placeholder={PHONE_PLACEHOLDER} maxLength={16} className="!text-lg !font-semibold" />
            </Form.Item>
            <Checkbox checked={rememberDriver} onChange={(event) => setRememberDriver(event.target.checked)} className="!mb-4">
              Driver agrees to be remembered for 12 months
            </Checkbox>
            <Button type="primary" htmlType="submit" size="large" block loading={busy} icon={<SendOutlined />}>
              Send code
            </Button>
          </Form>
          <OverrideLink busy={busy} onAdmit={onAdmitWithoutCode} />
          <CancelLink onCancel={onCancel} />
        </div>
      );

    case "code":
      return (
        <div>
          <PlateHeading plate={step.plateNumber} note={`Code sent to ${step.maskedPhone}. Ask the driver to read it out.`} />
          <Input.OTP
            length={CODE_LENGTH}
            size="large"
            autoFocus
            inputMode="numeric"
            disabled={busy}
            onChange={(code) => code.length === CODE_LENGTH && onSubmitCode(code)}
            className="!mb-4"
          />
          <Button block onClick={() => onSendCode(step.phoneNumber, step.rememberDriver)} loading={busy} disabled={busy}>
            Send the code again
          </Button>
          <OverrideLink busy={busy} onAdmit={onAdmitWithoutCode} />
          <CancelLink onCancel={onCancel} />
        </div>
      );

    case "recognised":
      return (
        <div>
          <PlateHeading plate={step.plateNumber} note={`${RECOGNISED_REASON[step.via]} · ${step.maskedPhone}`} />
          <Button type="primary" size="large" block icon={<CheckCircleOutlined />} loading={busy} onClick={onAdmitRecognised}>
            Admit and assign a space
          </Button>
          <CancelLink onCancel={onCancel} />
        </div>
      );

    case "admitted":
      return (
        <div className="text-center py-4">
          <p className="text-text-dim mb-1">{step.vehicle.plateNumber} is in. Send them to</p>
          <p className="text-6xl font-bold text-primary-text mb-2" aria-live="polite">
            {step.vehicle.slot?.label ?? "—"}
          </p>
          <StatusTag status="ENTERED" />
          <CancelLink onCancel={onCancel} label="Next car" />
        </div>
      );

    case "inside":
      return (
        <div>
          <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
            <h2 className="text-3xl font-bold text-primary-text">{step.vehicle.plateNumber}</h2>
            <StatusTag status={step.vehicle.entryStatus} />
          </div>
          <Descriptions
            bordered
            size="small"
            column={1}
            className="mb-6"
            items={[
              { key: "space", label: "Parking space", children: step.vehicle.slot?.label ?? "N/A" },
              { key: "since", label: "Entered at", children: step.vehicle.entryTime ? formatDateTime(step.vehicle.entryTime) : "N/A" },
              { key: "contact", label: "Driver contact", children: step.vehicle.eventPhone ?? "N/A" },
            ]}
          />
          <Button type="primary" size="large" block icon={<LogoutOutlined />} loading={busy} onClick={onMarkExit}>
            Mark exit and free the space
          </Button>
          <CancelLink onCancel={onCancel} />
        </div>
      );
  }
}

function PlateHeading({ plate, note }: { plate: string; note: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-3xl font-bold text-primary-text">{plate}</h2>
      <Typography.Text type="secondary">{note}</Typography.Text>
    </div>
  );
}

/** For the organiser when texts are not arriving. Asks why, so the dashboard can show which cars were admitted this way. */
function OverrideLink({ busy, onAdmit }: { busy: boolean; onAdmit: (reason: string) => void }) {
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<{ reason: string }>();
  return (
    <>
      <Button type="link" block disabled={busy} onClick={() => setOpen(true)} className="!mt-2">
        Admit without a code (organiser)
      </Button>
      <Modal
        title="Admit without a code"
        open={open}
        okText="Admit car"
        confirmLoading={busy}
        onCancel={() => setOpen(false)}
        onOk={() => form.submit()}
        destroyOnHidden
      >
        <p className="mb-4 text-text-dim">Only the organiser can do this. The driver's number will be marked unconfirmed.</p>
        <Form
          form={form}
          name="gate-override"
          layout="vertical"
          onFinish={({ reason }) => {
            onAdmit(reason.trim());
            setOpen(false);
          }}
        >
          <Form.Item name="reason" label="Why?" rules={[{ required: true, whitespace: true, min: 3, message: "Say why the code could not be used." }]} className="!mb-0">
            <Input autoFocus maxLength={200} placeholder="e.g. SMS not arriving" />
          </Form.Item>
        </Form>
      </Modal>
    </>
  );
}

function CancelLink({ onCancel, label = "Cancel" }: { onCancel: () => void; label?: string }) {
  return (
    <Button type="text" block icon={<CloseOutlined />} onClick={onCancel} className="!mt-3">
      {label}
    </Button>
  );
}
