"use client";

import { useState } from "react";
import { Button, Card, Checkbox, Form, Input, Result, Steps } from "antd";
import { ArrowLeftOutlined, SendOutlined } from "@ant-design/icons";
import { useConfirmEventRegistration, useRequestEventRegistration } from "@/hooks/use-event-registration";
import { pakistaniMobileRule, PHONE_PLACEHOLDER } from "@/lib/phone";

const CODE_LENGTH = 6;

type Stage =
  | { name: "details" }
  | { name: "code"; registrationId: string; maskedPhone: string; plateNumber: string; phoneNumber: string; rememberDriver: boolean }
  | { name: "done"; plateNumber: string; eventName: string };

const STEP_INDEX = { details: 0, code: 1, done: 2 } as const;

/**
 * A driver registers their own car for the event: plate and number, then the code texted to that number.
 * At the gate the plate is then enough to be let in, with no number to type and no code to wait for.
 */
export function EventRegistrationFlow({ publicToken, onBack }: { publicToken: string; onBack: () => void }) {
  const [stage, setStage] = useState<Stage>({ name: "details" });
  const request = useRequestEventRegistration(publicToken);
  const confirm = useConfirmEventRegistration(publicToken);

  const sendCode = async (plateNumber: string, phoneNumber: string, rememberDriver: boolean) => {
    const sent = await request.mutateAsync({ plateNumber, phoneNumber, rememberDriver }).catch(() => null);
    if (sent) setStage({ name: "code", ...sent, plateNumber, phoneNumber, rememberDriver });
  };

  const submitCode = async (code: string) => {
    if (stage.name !== "code") return;
    const registered = await confirm.mutateAsync({ registrationId: stage.registrationId, code }).catch(() => null);
    if (registered) setStage({ name: "done", ...registered });
  };

  return (
    <>
      {stage.name !== "done" && (
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={stage.name === "code" ? () => setStage({ name: "details" }) : onBack} className="!mb-2 !px-0">
          Back
        </Button>
      )}
      <Steps size="small" current={STEP_INDEX[stage.name]} className="!mb-6" items={[{ title: "Your car" }, { title: "Confirm" }, { title: "Registered" }]} />

      <Card>
        {stage.name === "details" && (
          <>
            <h1 className="text-xl font-semibold text-text">Register your car</h1>
            <p className="mt-1 mb-5 text-text-dim">Register now and skip the wait at the gate: staff recognise your plate and let you in.</p>
            <Form
              name="event-registration"
              layout="vertical"
              onFinish={(values: { plateNumber: string; phoneNumber: string; rememberDriver?: boolean }) =>
                sendCode(values.plateNumber.trim(), values.phoneNumber.trim(), values.rememberDriver ?? false)
              }
            >
              <Form.Item name="plateNumber" label="Number plate" rules={[{ required: true, whitespace: true, message: "Enter your number plate." }]}>
                <Input size="large" placeholder="e.g. LEA 4729" maxLength={20} className="!font-semibold" />
              </Form.Item>
              <Form.Item
                name="phoneNumber"
                label="Your mobile number"
                extra="We text a code to confirm it. The organiser can reach you here if there is a problem with your car."
                rules={[{ required: true, whitespace: true, message: "Enter your mobile number." }, pakistaniMobileRule]}
              >
                <Input size="large" inputMode="tel" placeholder={PHONE_PLACEHOLDER} maxLength={16} />
              </Form.Item>
              <Form.Item name="rememberDriver" valuePropName="checked">
                <Checkbox>Remember my number and plate for 12 months, so I am not asked again at PakLink events</Checkbox>
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block loading={request.isPending} icon={<SendOutlined />}>
                Send me a code
              </Button>
            </Form>
          </>
        )}

        {stage.name === "code" && (
          <>
            <h1 className="text-xl font-semibold text-text">Enter the code</h1>
            <p className="mt-1 mb-5 text-text-dim">
              We sent a {CODE_LENGTH}-digit code to {stage.maskedPhone} for {stage.plateNumber}.
            </p>
            <Input.OTP length={CODE_LENGTH} size="large" autoFocus inputMode="numeric" disabled={confirm.isPending} onChange={(code) => code.length === CODE_LENGTH && submitCode(code)} className="!mb-4" />
            <Button block loading={request.isPending} onClick={() => sendCode(stage.plateNumber, stage.phoneNumber, stage.rememberDriver)}>
              Send the code again
            </Button>
          </>
        )}

        {stage.name === "done" && (
          <Result
            status="success"
            title={<h1>You are registered</h1>}
            subTitle={`${stage.plateNumber} is registered for ${stage.eventName}. At the gate, staff will recognise your plate and let you in.`}
          />
        )}
      </Card>
    </>
  );
}
