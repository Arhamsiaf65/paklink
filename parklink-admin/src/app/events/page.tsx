"use client";

import { useMemo, useState } from "react";
import { Button, Card, Empty, Input, Popconfirm, Table, Tabs, type TableProps } from "antd";
import { CheckOutlined, SearchOutlined } from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { useApproveEvent, usePlatformEvents } from "@/hooks/use-admin-data";
import { formatDateTime } from "@/lib/dates";
import type { PlatformEvent } from "@/services/admin.service";
import { tablePagination } from "@/lib/pagination";

type EventFilter = "ALL" | "REVIEW";

const needsApproval = (event: PlatformEvent) => event.paymentStatus === "MANUAL_VERIFICATION";

function ApproveButton({ event }: { event: PlatformEvent }) {
  const approve = useApproveEvent();
  return (
    <Popconfirm
      title={`Approve ${event.name}?`}
      description="Confirms the cash payment and lets the event go live."
      okText="Approve"
      onConfirm={() => approve.mutateAsync(event.id)}
    >
      <Button type="primary" size="small" icon={<CheckOutlined />} loading={approve.isPending}>
        Approve
      </Button>
    </Popconfirm>
  );
}

const COLUMNS: TableProps<PlatformEvent>["columns"] = [
  {
    title: "Event",
    dataIndex: "name",
    render: (name: string, event) => (
      <>
        <span className="block font-medium text-text">{name}</span>
        <span className="block text-sm text-text-dim">{formatDateTime(event.startsAt)}</span>
      </>
    ),
  },
  { title: "Organisation", key: "organisation", render: (_, event) => event.organization?.name ?? "Unknown organisation" },
  { title: "Status", dataIndex: "status", render: (status: string) => <StatusTag status={status} /> },
  {
    title: "Payment",
    key: "payment",
    render: (_, event) => (
      <>
        <span className="block text-text">{event.paymentMethod === "COD" ? "Cash" : "Card"}</span>
        <StatusTag status={event.paymentStatus} className="!m-0 !mt-1" />
      </>
    ),
  },
  {
    title: "Actions",
    key: "actions",
    align: "right",
    render: (_, event) => (needsApproval(event) ? <ApproveButton event={event} /> : <span className="text-text-faint">—</span>),
  },
];

export default function EventsPage() {
  const { data: events = [], isLoading, isError, refetch } = usePlatformEvents();
  const [filter, setFilter] = useState<EventFilter>("ALL");
  const [search, setSearch] = useState("");

  const searched = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return events;
    return events.filter((event) => event.name.toLowerCase().includes(term) || event.organization?.name.toLowerCase().includes(term));
  }, [events, search]);
  const awaiting = searched.filter(needsApproval);
  const visible = filter === "REVIEW" ? awaiting : searched;

  return (
    <AdminLayout>
      <PageHeader
        homeHref="/"
        breadcrumb={[{ title: "Management" }, { title: "Events" }]}
        title="Events"
        subtitle="Every event on the platform. Cash-paid events need approval before they go live."
        actions={
          <Input
            allowClear
            prefix={<SearchOutlined className="text-text-faint" />}
            placeholder="Search by event or organisation..."
            value={search}
            onChange={(changeEvent) => setSearch(changeEvent.target.value)}
            className="!w-80"
            aria-label="Search events"
          />
        }
      />

      <Tabs
        activeKey={filter}
        onChange={(key) => setFilter(key as EventFilter)}
        items={[
          { key: "ALL", label: `All (${searched.length})` },
          { key: "REVIEW", label: `Awaiting approval (${awaiting.length})` },
        ]}
      />

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          className="paklink-table"
          rowKey="id"
          columns={COLUMNS}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("events")}
          scroll={{ x: 900 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No events found" /> }}
        />
      </Card>
    </AdminLayout>
  );
}
