"use client";

import { useState, type ReactNode } from "react";
import { useParams, useRouter } from "next/navigation";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Alert, Button, Card, Input, Result, Skeleton, Steps, Tooltip } from "antd";
import {
  AlertOutlined,
  ArrowLeftOutlined,
  BulbOutlined,
  CameraOutlined,
  CarOutlined,
  MessageOutlined,
  PhoneOutlined,
  RightOutlined,
  SafetyOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { MobileFlowLayout } from "@/components/layout/mobile-flow-layout";
import { VerifyCarDialog } from "@/components/scan/verify-car-dialog";
import type { PlateComparison } from "@/lib/plate-match";
import { getApiErrorMessage, isRateLimited } from "@/lib/api-error";
import { REPORTS_OWN_ERROR } from "@/lib/query-client";
import { notify } from "@/lib/notify";
import { getCoordinates } from "@/lib/geolocation";
import { cn } from "@/lib/utils";
import { fetchScanTarget, sendScanAlert, startContactSession, type AlertMethod, type AlertType } from "@/services/scan.service";

const ISSUES: { id: AlertType; label: string; icon: ReactNode }[] = [
  { id: "blocking", label: "Vehicle Blocking", icon: <CarOutlined /> },
  { id: "collision", label: "Collision", icon: <WarningOutlined /> },
  { id: "headlights", label: "Headlights Left On", icon: <BulbOutlined /> },
  { id: "security", label: "Security Risk", icon: <SafetyOutlined /> },
];

/** Emergency contacts are only alerted for situations that could hurt someone. */
const EMERGENCY_ISSUES: ReadonlySet<AlertType> = new Set(["collision", "security"]);

function ContactOption({ icon, title, description, onClick, loading, disabled }: {
  icon: ReactNode;
  title: string;
  description: string;
  onClick: () => void;
  loading?: boolean;
  disabled?: boolean;
}) {
  return (
    <Button block size="large" onClick={onClick} loading={loading} disabled={disabled} className="!flex !h-auto !items-center !justify-start !gap-3 !px-4 !py-3 !text-left">
      <span className="text-xl text-primary-text" aria-hidden="true">
        {icon}
      </span>
      <span className="flex-1 min-w-0">
        <span className="block font-medium text-text">{title}</span>
        <span className="block whitespace-normal text-sm font-normal text-text-dim">{description}</span>
      </span>
      <RightOutlined className="text-xs text-text-faint" aria-hidden="true" />
    </Button>
  );
}

export default function ScanPage() {
  const params = useParams();
  const router = useRouter();
  const identifier = params.qrId as string;
  const [step, setStep] = useState<0 | 1 | 2>(0);
  const [issue, setIssue] = useState<AlertType>("blocking");
  const [message, setMessage] = useState("");
  const [isVerifying, setIsVerifying] = useState(false);
  const [verification, setVerification] = useState<PlateComparison | null>(null);

  const { data: target, isLoading, error } = useQuery({ queryKey: ["scan", identifier], queryFn: () => fetchScanTarget(identifier), retry: false, meta: REPORTS_OWN_ERROR });

  const startChat = useMutation({
    mutationFn: () => startContactSession(identifier, message.trim()),
    onSuccess: (scannerToken) => router.push(`/contact/s/${scannerToken}`),
    onError: (chatError) => notify.error(getApiErrorMessage(chatError, "Could not start the chat. Please try again.")),
  });

  // A call is a chat that rings at once: the scanner lands in the chat, ready to tap "Start call".
  const startCall = useMutation({
    mutationFn: async () => startContactSession(identifier, "", await getCoordinates()),
    onSuccess: (scannerToken) => router.push(`/contact/s/${scannerToken}?call=1`),
    onError: (callError) => notify.error(getApiErrorMessage(callError, "Could not start the call. Please try again.")),
  });

  const sendAlert = useMutation({
    // The emergency contacts get the scanner's location too, when the phone allows it.
    mutationFn: async (method: AlertMethod) => sendScanAlert(identifier, issue, method, await getCoordinates()),
    onSuccess: () => setStep(2),
    onError: (alertError) => notify.error(getApiErrorMessage(alertError, "Failed to send the alert. Please try again.")),
  });

  const plate = target?.registrationNumber ?? identifier;
  const isEmergency = EMERGENCY_ISSUES.has(issue);
  const busy = startChat.isPending || sendAlert.isPending || startCall.isPending;

  if (isLoading) {
    return (
      <MobileFlowLayout caption="Contact the owner anonymously">
        <Card>
          <Skeleton active paragraph={{ rows: 5 }} />
        </Card>
      </MobileFlowLayout>
    );
  }

  if (isRateLimited(error)) {
    return (
      <MobileFlowLayout caption="Contact the owner anonymously">
        <Card>
          <Result status="warning" title="Too many scans" subTitle={getApiErrorMessage(error, "You are scanning too quickly. Please wait a minute and try again.")} />
        </Card>
      </MobileFlowLayout>
    );
  }

  if (error || !target) {
    return (
      <MobileFlowLayout caption="Contact the owner anonymously">
        <Card>
          <Result status="404" title="Vehicle not found" subTitle={getApiErrorMessage(error, "We couldn't find this sticker. Check the code and try again.")} />
        </Card>
      </MobileFlowLayout>
    );
  }

  return (
    <MobileFlowLayout caption="Contact the owner anonymously">
      <Card className="!mb-4" styles={{ body: { padding: 16 } }}>
        <div className="flex items-center justify-between gap-3">
          <span className="text-text-dim">Vehicle</span>
          <span className="rounded-sm border-2 border-text bg-white px-3 py-1 font-mono text-base font-bold tracking-wider text-black">{plate}</span>
        </div>
        {target.registrationNumber && (
          <>
            <Tooltip title="Optional: point your camera at the car to see that this sticker belongs to it">
              <Button block icon={<CameraOutlined />} onClick={() => setIsVerifying(true)} className="!mt-3">
                Check it&apos;s this car
              </Button>
            </Tooltip>
            {verification === "match" && <Alert className="!mt-3" type="success" showIcon title={`Sticker matches ${target.registrationNumber}`} />}
            {verification === "different" && (
              <Alert
                className="!mt-3"
                type="warning"
                showIcon
                title="This sticker is registered to a different plate. It may have been moved. Your message still goes to the sticker's owner."
              />
            )}
          </>
        )}
      </Card>
      {target.registrationNumber && (
        <VerifyCarDialog registration={target.registrationNumber} open={isVerifying} onClose={() => setIsVerifying(false)} onResult={setVerification} />
      )}

      <Steps size="small" responsive={false} current={step} className="!mb-4" items={[{ title: "Issue" }, { title: "Contact" }, { title: "Sent" }]} />

      <Card>
        {step === 0 && (
          <>
            <h1 className="text-xl font-semibold text-text">What&apos;s the issue?</h1>
            <p className="mt-1 mb-5 text-text-dim">Pick a reason. The owner will not see your number.</p>
            <div className="grid grid-cols-2 gap-3">
              {ISSUES.map((option) => {
                const selected = option.id === issue;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setIssue(option.id)}
                    className={cn(
                      "flex flex-col items-center gap-2 rounded-md border px-3 py-4 text-center transition-colors",
                      selected ? "border-primary bg-primary-soft text-primary-text" : "border-line bg-card text-text hover:border-primary",
                    )}
                  >
                    <span className="text-2xl" aria-hidden="true">
                      {option.icon}
                    </span>
                    <span className="text-sm font-medium">{option.label}</span>
                  </button>
                );
              })}
            </div>
            <Button type="primary" size="large" block className="!mt-6" onClick={() => setStep(1)}>
              Next step
            </Button>
          </>
        )}

        {step === 1 && (
          <>
            <Button type="link" icon={<ArrowLeftOutlined />} onClick={() => setStep(0)} className="!mb-2 !px-0">
              Back
            </Button>
            <h1 className="text-xl font-semibold text-text">How should we tell them?</h1>
            <p className="mt-1 mb-5 text-text-dim">Choose how to reach the owner. Your number stays private.</p>
            <div className="space-y-3">
              {target.allowMessages && (
                <>
                  <Input.TextArea
                    value={message}
                    onChange={(changeEvent) => setMessage(changeEvent.target.value)}
                    placeholder="Optional: type a message to the owner (e.g. 'You left your lights on')"
                    rows={2}
                    maxLength={500}
                  />
                  <ContactOption
                    icon={<MessageOutlined />}
                    title="Anonymous Message"
                    description="Chat with the owner; they get an SMS alert"
                    onClick={() => startChat.mutate()}
                    loading={startChat.isPending}
                    disabled={busy}
                  />
                </>
              )}
              {target.allowCalls && (
                <ContactOption
                  icon={<PhoneOutlined />}
                  title="Anonymous Call"
                  description="Masked voice call; the owner also sees where you are"
                  onClick={() => startCall.mutate()}
                  loading={startCall.isPending}
                  disabled={busy}
                />
              )}
              {target.allowEmergencyAlerts && (
                <ContactOption
                  icon={<AlertOutlined />}
                  title="Emergency Broadcast"
                  description={isEmergency ? "Notify the owner's emergency contacts, with your location" : "Only for collisions and security risks"}
                  onClick={() => sendAlert.mutate("emergency")}
                  loading={sendAlert.isPending && sendAlert.variables === "emergency"}
                  disabled={busy || !isEmergency}
                />
              )}
            </div>
          </>
        )}

        {step === 2 && (
          <Result
            status="success"
            title="Alert sent"
            subTitle="The owner has been notified anonymously. Thank you for being considerate."
            extra={<Button onClick={() => setStep(0)}>Report something else</Button>}
          />
        )}
      </Card>
    </MobileFlowLayout>
  );
}
