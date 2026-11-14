"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { Button, Card, Form, Input, Result, Spin, Steps, Tooltip } from "antd";
import { ArrowLeftOutlined, CameraOutlined, SendOutlined } from "@ant-design/icons";
import { PlateCameraModal } from "@/components/plates/plate-camera-modal";
import type { PlateDescription } from "@/components/plates/live-plate-camera";
import type { PlateConsensus } from "@/lib/plate-consensus";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { reportEventIncident } from "@/services/incident.service";

type Step = 0 | 1 | 2;

// Long enough to read the confirmation before the chat opens.
const CHAT_REDIRECT_DELAY_MS = 3000;

/** Reporting a problem with a parked car: identify it, describe the issue, and the driver is alerted anonymously. */
export function EventReportFlow({ publicToken, onBack }: { publicToken: string; onBack: () => void }) {
  const router = useRouter();
  const [step, setStep] = useState<Step>(0);
  const [vehicle, setVehicle] = useState("");
  const [chatPath, setChatPath] = useState<string | null>(null);
  const [vehicleForm] = Form.useForm<{ vehicle: string }>();
  const [isCameraOpen, setIsCameraOpen] = useState(false);

  // The camera only fills in the plate; the incident is still matched by the server against the cars inside.
  const describePlate = useCallback((consensus: PlateConsensus): PlateDescription => ({ label: consensus.text, tone: "good" }), []);
  const fillPlateFromCamera = useCallback(
    (consensus: PlateConsensus) => {
      vehicleForm.setFieldsValue({ vehicle: consensus.text });
      setIsCameraOpen(false);
    },
    [vehicleForm],
  );

  const report = useMutation({
    mutationFn: (description: string) => reportEventIncident(publicToken, vehicle, description),
    onSuccess: ({ reporterToken }) => {
      setChatPath(`/contact/s/${reporterToken}`);
      setStep(2);
    },
    onError: (error) => {
      notify.error(getApiErrorMessage(error, "Failed to submit issue"));
      // A car that is not inside sends the guest back to correct the plate or space.
      if (isAxiosError(error) && error.response?.status === 404) setStep(0);
    },
  });

  useEffect(() => {
    if (!chatPath) return;
    const timer = setTimeout(() => router.push(chatPath), CHAT_REDIRECT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [chatPath, router]);

  return (
    <>
      {step === 0 && (
        <Button type="link" icon={<ArrowLeftOutlined />} onClick={onBack} className="!mb-2 !px-0">
          Back
        </Button>
      )}
      <Steps size="small" current={step} className="!mb-6" items={[{ title: "Vehicle" }, { title: "Issue" }, { title: "Driver told" }]} />

      <Card>
        {step === 0 && (
          <>
            <h1 className="text-xl font-semibold text-text">Identify the vehicle</h1>
            <p className="mt-1 mb-5 text-text-dim">Enter its number plate, or the parking space number painted on the ground (like A-3-07).</p>
            <Form
              form={vehicleForm}
              name="event-vehicle"
              layout="vertical"
              initialValues={{ vehicle }}
              onFinish={(values: { vehicle: string }) => {
                setVehicle(values.vehicle.trim());
                setStep(1);
              }}
            >
              <Form.Item name="vehicle" label="Number plate or parking space" rules={[{ required: true, whitespace: true, message: "Enter the number plate or parking space." }]}>
                <Input
                  size="large"
                  placeholder="e.g. LEA 4729 or A-3-07"
                  suffix={
                    <Tooltip title="Read the plate with your camera">
                      <Button type="text" aria-label="Read the plate with your camera" icon={<CameraOutlined />} onClick={() => setIsCameraOpen(true)} />
                    </Tooltip>
                  }
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block>
                Continue
              </Button>
            </Form>
          </>
        )}

        {step === 1 && (
          <>
            <h1 className="text-xl font-semibold text-text">Describe the issue</h1>
            <p className="mt-1 mb-5 text-text-dim">
              Reporting vehicle <span className="font-semibold text-text">{vehicle}</span>.
            </p>
            <Form name="event-issue" layout="vertical" onFinish={(values: { description: string }) => report.mutate(values.description.trim())}>
              <Form.Item name="description" label="What's wrong?" rules={[{ required: true, whitespace: true, message: "Please describe the issue" }]}>
                <Input.TextArea rows={4} maxLength={500} placeholder="e.g. The vehicle is blocking the exit and has its lights left on." />
              </Form.Item>
              <div className="flex gap-3">
                <Button size="large" icon={<ArrowLeftOutlined />} onClick={() => setStep(0)}>
                  Back
                </Button>
                <Button type="primary" htmlType="submit" size="large" block loading={report.isPending} icon={<SendOutlined />}>
                  Notify driver
                </Button>
              </div>
            </Form>
          </>
        )}

        {step === 2 && (
          <Result
            status="success"
            title={<h1>Driver Notified!</h1>}
            subTitle="We've sent the driver an urgent SMS. Opening your anonymous chat with them..."
            extra={<Spin />}
          />
        )}
      </Card>
      <PlateCameraModal title="Point the camera at the car's number plate" open={isCameraOpen} onClose={() => setIsCameraOpen(false)} describe={describePlate} onLock={fillPlateFromCamera} />
    </>
  );
}
