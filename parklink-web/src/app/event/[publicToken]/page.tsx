"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Card } from "antd";
import { AlertOutlined, CarOutlined, RightOutlined } from "@ant-design/icons";
import { EventRegistrationFlow } from "@/components/events/event-registration-flow";
import { EventReportFlow } from "@/components/events/event-report-flow";
import { MobileFlowLayout } from "@/components/layout/mobile-flow-layout";
import type { ReactNode } from "react";

type Mode = "choose" | "register" | "report";

const CAPTIONS: Record<Mode, string> = {
  choose: "Event parking",
  register: "Register your car",
  report: "Anonymous issue reporting",
};

function Choice({ icon, title, description, onClick }: { icon: ReactNode; title: string; description: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex w-full items-center gap-4 rounded-md border border-line bg-card px-4 py-4 text-left transition-colors hover:border-primary"
    >
      <span className="text-2xl text-primary-text" aria-hidden="true">
        {icon}
      </span>
      <span className="min-w-0 flex-1">
        <span className="block font-semibold text-text">{title}</span>
        <span className="block text-sm text-text-dim">{description}</span>
      </span>
      <RightOutlined className="text-xs text-text-faint" aria-hidden="true" />
    </button>
  );
}

/** What anyone who scans the event's QR code sees: register their own car, or report a problem with another. */
export default function PublicEventPage() {
  const params = useParams();
  const publicToken = params.publicToken as string;
  const [mode, setMode] = useState<Mode>("choose");
  const backToChoice = () => setMode("choose");

  return (
    <MobileFlowLayout caption={CAPTIONS[mode]}>
      {mode === "choose" && (
        <Card>
          <h1 className="text-xl font-semibold text-text">Event parking</h1>
          <p className="mt-1 mb-5 text-text-dim">What would you like to do?</p>
          <div className="space-y-3">
            <Choice icon={<CarOutlined />} title="I'm parking here" description="Register your car now and skip the wait at the gate." onClick={() => setMode("register")} />
            <Choice icon={<AlertOutlined />} title="Report a problem with a car" description="Blocked exit, lights left on, damage. The driver is told anonymously." onClick={() => setMode("report")} />
          </div>
        </Card>
      )}
      {mode === "register" && <EventRegistrationFlow publicToken={publicToken} onBack={backToChoice} />}
      {mode === "report" && <EventReportFlow publicToken={publicToken} onBack={backToChoice} />}
    </MobileFlowLayout>
  );
}
