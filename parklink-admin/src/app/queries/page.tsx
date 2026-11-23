"use client";

import { useState } from "react";
import { Button, Card, Empty, Form, Input, Modal, Table, Tabs, type TableProps } from "antd";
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
  const [open, setOpen] = useState(false);
  const [form] = Form.useForm<{ reply: string }>();

  const submit = async ({ reply }: { reply: string }) => {
    await resolve.mutateAsync({ queryId: query.id, reply: reply?.trim() || undefined });
    setOpen(false);
  };

  return (
    <>
      <Button type="primary" size="small" icon={<CheckOutlined />} onClick={() => setOpen(true)}>
        Resolve
      </Button>
      <Modal title="Resolve query" open={open} onCancel={() => setOpen(false)} okText="Resolve" onOk={() => form.submit()} confirmLoading={resolve.isPending} destroyOnHidden>
        <p className="font-medium text-text">{query.subject}</p>
        <p className="text-text-dim">A reply is shown to the customer in their app and texted to them{query.phoneNumber ? "" : " (they have no phone number on file)"}.</p>
        <Form form={form} layout="vertical" onFinish={submit}>
          <Form.Item name="reply" label="Reply (optional)">
            <Input.TextArea rows={4} maxLength={2000} showCount placeholder="What we did, or what they should do next" />
          </Form.Item>
        </Form>
      </Modal>
    </>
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
        {query.reply && <span className="mt-1 block max-w-[520px] whitespace-pre-line text-sm text-primary-text">Reply: {query.reply}</span>}
      </>
    ),
  },
  {
    title: "From",
    key: "from",
    render: (_, query) => (
      <>
        <span className="block font-medium text-text">{query.name}</span>
        <span className="block text-sm text-text-dim">{query.phoneNumber || query.email || "No contact"}</span>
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
        subtitle="Requests from signed-in customers and the contact form. Resolve one with a reply and the customer is told."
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
