"use client";

import type { ReactNode } from "react";
import { Card, Empty, Skeleton } from "antd";
import { AlertOutlined, CalendarOutlined, DashboardOutlined, LoginOutlined, LogoutOutlined } from "@ant-design/icons";
import { PageHeader } from "@/components/shell";
import { LinkButton } from "@/components/ui/link-button";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { useMyDuties } from "@/hooks/use-event-access";
import { formatDateRange } from "@/lib/dates";
import { accessOfDuty, allowedSections, describeRole, eventBasePath, type EventSectionKey } from "@/lib/event-sections";
import type { StaffDuty } from "@/services/event-access.service";

/** The tools a staff member opens from here; the rest of an event's screens are reached from inside it. */
const DUTY_TOOLS: Partial<Record<EventSectionKey, { label: string; icon: ReactNode }>> = {
  overview: { label: "Open event", icon: <DashboardOutlined /> },
  gate: { label: "Gate", icon: <LoginOutlined /> },
  exit: { label: "Exit", icon: <LogoutOutlined /> },
  incidents: { label: "Incidents", icon: <AlertOutlined /> },
};

/** Live events first, then upcoming, then the rest. */
const STATUS_ORDER: Record<string, number> = { ACTIVE: 0, UPCOMING: 1, DRAFT: 2, ENDED: 3 };

function DutyCard({ duty }: { duty: StaffDuty }) {
  const access = accessOfDuty(duty);
  const tools = allowedSections(access).filter((section) => DUTY_TOOLS[section.key]);
  const base = eventBasePath(duty.event.id);

  return (
    <Card className="h-full" styles={{ body: { display: "flex", height: "100%", flexDirection: "column", gap: 16 } }}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-primary-soft text-xl text-primary-text" aria-hidden="true">
          <CalendarOutlined />
        </span>
        <StatusTag status={duty.event.status} className="!m-0" />
      </div>
      <div>
        <h2 className="m-0 text-lg font-semibold text-text">{duty.event.name}</h2>
        <p className="mb-0 mt-1 text-sm text-text-dim">{formatDateRange(duty.event.startsAt, duty.event.endsAt)}</p>
        <p className="mb-0 mt-2 text-sm text-text">{describeRole(access)}</p>
      </div>
      <div className="mt-auto flex flex-wrap gap-2 border-t border-line pt-4">
        {tools.map((section, index) => {
          const tool = DUTY_TOOLS[section.key]!;
          return (
            <LinkButton key={section.key} href={`${base}${section.path}`} type={index === 0 ? "primary" : "default"} icon={tool.icon} size="large">
              {tool.label}
            </LinkButton>
          );
        })}
      </div>
    </Card>
  );
}

/** Where event staff start: each event they work at, with the tools of their role one tap away. */
export default function DutiesPage() {
  const { data, isLoading, isError, refetch } = useMyDuties();
  const duties = [...(data?.duties ?? [])].sort((a, b) => (STATUS_ORDER[a.event.status] ?? 9) - (STATUS_ORDER[b.event.status] ?? 9));

  return (
    <>
      <PageHeader breadcrumb={[{ title: "My duties" }]} title="My duties" subtitle="The events you work at, and the tools of your role." />
      {isLoading ? (
        <Card>
          <Skeleton active paragraph={{ rows: 4 }} />
        </Card>
      ) : isError ? (
        <Card>
          <LoadFailed onRetry={() => refetch()} what="your duties" />
        </Card>
      ) : duties.length === 0 ? (
        <Card>
          <Empty description="You are not on the staff of any event yet. The organiser adds you." />
        </Card>
      ) : (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
          {duties.map((duty) => (
            <DutyCard key={duty.event.id} duty={duty} />
          ))}
        </div>
      )}
    </>
  );
}
