"use client";

import { useState } from "react";
import { Button, Card, Empty, Table, Tabs, type TableProps } from "antd";
import { CheckOutlined } from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { useResolveQuery, useSupportQueries } from "@/hooks/use-admin-data";
import { formatDateTime } from "@/lib/dates";
import type { SupportQuery } from "@/services/admin.service";
import { tablePagination } from "@/lib/pagination";

type QueryFilter = "ALL" | SupportQuery["status"];

function ResolveButton({ query }: { query: SupportQuery }) {
  const resolve = useResolveQuery();
  return (
    <Button type="primary" size="small" icon={<CheckOutlined />} loading={resolve.isPending} onClick={() => resolve.mutate(query.id)}>
      Resolve
    </Button>
  );
}

const COLUMNS: TableProps<SupportQuery>["columns"] = [
  {
    title: "Query",
    dataIndex: "subject",
    render: (subject: string, query) => (
      <>
        <span className="block font-medium text-text">{subject}</span>
        <span className="block max-w-[520px] whitespace-pre-line text-sm text-text-dim">{query.message}</span>
      </>
    ),
  },
  { title: "Status", dataIndex: "status", render: (status: string) => <StatusTag status={status} /> },
  { title: "Received", dataIndex: "createdAt", render: (createdAt: string) => formatDateTime(createdAt) },
  {
    title: "Actions",
    key: "actions",
    align: "right",
    render: (_, query) => (query.status === "OPEN" ? <ResolveButton query={query} /> : <span className="text-text-faint">—</span>),
  },
];

export default function QueriesPage() {
  const { data: queries = [], isLoading, isError, refetch } = useSupportQueries();
  const [filter, setFilter] = useState<QueryFilter>("ALL");
  const open = queries.filter((query) => query.status === "OPEN").length;
  const visible = filter === "ALL" ? queries : queries.filter((query) => query.status === filter);

  return (
    <AdminLayout>
      <PageHeader
        homeHref="/"
        breadcrumb={[{ title: "Support" }, { title: "Queries" }]}
        title="Support Queries"
        subtitle="Questions sent through the contact form, oldest first to answer."
      />

      <Tabs
        activeKey={filter}
        onChange={(key) => setFilter(key as QueryFilter)}
        items={[
          { key: "ALL", label: `All (${queries.length})` },
          { key: "OPEN", label: `Open (${open})` },
          { key: "RESOLVED", label: `Resolved (${queries.length - open})` },
        ]}
      />

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          className="paklink-table"
          rowKey="id"
          columns={COLUMNS}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("queries")}
          scroll={{ x: 820 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No support queries" /> }}
        />
      </Card>
    </AdminLayout>
  );
}
