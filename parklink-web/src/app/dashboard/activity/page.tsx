"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Card, Empty, Tabs, Tag, type TableProps } from "antd";
import { MessageOutlined, PhoneOutlined, WarningOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { AppTable } from "@/components/ui/app-table";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { LinkButton } from "@/components/ui/link-button";
import { StatusTag } from "@/components/ui/status-tag";
import { isOpenChat } from "@/hooks/use-driver-dashboard";
import { formatDateTime } from "@/lib/dates";
import { fetchActivity, type DriverInteraction, type InteractionCall } from "@/services/driver-dashboard.service";
import { formatCallDuration } from "@/lib/call-events";
import { tablePagination } from "@/lib/pagination";

type ActivityFilter = "ALL" | "OPEN" | "CLOSED";

const INTERACTION_TYPES: Record<DriverInteraction["type"], { label: string; icon: ReactNode }> = {
  MESSAGE: { label: "Anonymous message", icon: <MessageOutlined /> },
  CALL: { label: "Call request", icon: <PhoneOutlined /> },
  EVENT_INCIDENT: { label: "Event incident report", icon: <WarningOutlined /> },
};

/** Pure: one call as the owner would describe it, e.g. "Missed call" or "Answered · 2:05". */
function describeCall(call: InteractionCall): { label: string; color: "success" | "error" | "default" | "processing" } {
  const outgoing = call.callerRole === "OWNER";
  if (call.status === "RINGING") return { label: "Ringing", color: "processing" };
  if (call.status === "MISSED") return { label: outgoing ? "No answer" : "Missed call", color: outgoing ? "default" : "error" };
  if (call.status === "REJECTED") return { label: outgoing ? "Declined by them" : "Declined", color: "default" };
  if (!call.answeredAt || !call.endedAt) return { label: "In progress", color: "processing" };

  const seconds = (new Date(call.endedAt).getTime() - new Date(call.answeredAt).getTime()) / 1000;
  return { label: `${outgoing ? "You called" : "Answered"} · ${formatCallDuration(seconds)}`, color: "success" };
}

const COLUMNS: TableProps<DriverInteraction>["columns"] = [
  {
    title: "Interaction",
    dataIndex: "type",
    render: (type: DriverInteraction["type"]) => (
      <span className="inline-flex items-center gap-3 text-text">
        <span className="flex h-9 w-9 items-center justify-center rounded-md bg-primary-soft text-primary-text" aria-hidden="true">
          {INTERACTION_TYPES[type].icon}
        </span>
        {INTERACTION_TYPES[type].label}
      </span>
    ),
  },
  {
    title: "Vehicle",
    key: "vehicle",
    render: (_, interaction) =>
      interaction.sticker?.asset?.vehicle?.registrationNumber ?? interaction.sticker?.asset?.name ?? (
        <span className="text-text-faint">Unassigned sticker</span>
      ),
  },
  {
    title: "Sticker",
    key: "sticker",
    render: (_, interaction) => <span className="font-mono text-sm text-text-dim">{interaction.sticker?.code ?? "—"}</span>,
  },
  {
    title: "Status",
    dataIndex: "status",
    render: (_, interaction) =>
      isOpenChat(interaction) ? <Tag color="error" className="!m-0">Waiting for you</Tag> : <StatusTag status={interaction.status} />,
  },
  {
    title: "Calls",
    key: "calls",
    render: (_, interaction) =>
      interaction.callSessions.length === 0 ? (
        <span className="text-text-faint">—</span>
      ) : (
        <span className="flex flex-wrap gap-1">
          {interaction.callSessions.map((call) => {
            const { label, color } = describeCall(call);
            return (
              <Tag key={call.id} color={color} icon={<PhoneOutlined />} className="!m-0">
                {label}
              </Tag>
            );
          })}
        </span>
      ),
  },
  { title: "When", dataIndex: "createdAt", render: (createdAt: string) => formatDateTime(createdAt) },
  {
    title: "Actions",
    key: "actions",
    align: "right",
    render: (_, interaction) =>
      isOpenChat(interaction) && interaction.ownerToken ? (
        <LinkButton type="primary" size="small" href={`/contact/o/${interaction.ownerToken}`}>
          Reply
        </LinkButton>
      ) : null,
  },
];

export default function DashboardActivityPage() {
  const { data: activity = [], isLoading, isError, refetch } = useQuery({ queryKey: ["activity"], queryFn: fetchActivity });
  const [filter, setFilter] = useState<ActivityFilter>("ALL");

  const open = useMemo(() => activity.filter((interaction) => isOpenChat(interaction)), [activity]);
  const visible = filter === "ALL" ? activity : filter === "OPEN" ? open : activity.filter((interaction) => !isOpenChat(interaction));

  return (
    <>
      <PageHeader
        breadcrumb={[{ title: "Protection" }, { title: "Activity log" }]}
        title="Activity log"
        subtitle="Every scan, message and call request about your vehicles."
      />

      <Tabs
        activeKey={filter}
        onChange={(key) => setFilter(key as ActivityFilter)}
        items={[
          { key: "ALL", label: `All (${activity.length})` },
          { key: "OPEN", label: `Waiting for you (${open.length})` },
          { key: "CLOSED", label: `Closed (${activity.length - open.length})` },
        ]}
      />

      <Card styles={{ body: { padding: 0 } }}>
        <AppTable
          rowKey="id"
          columns={COLUMNS}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("alerts")}
          scroll={{ x: 1040 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No activity yet" /> }}
        />
      </Card>
    </>
  );
}
