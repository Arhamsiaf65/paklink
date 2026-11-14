"use client";

import { useMemo, useState } from "react";
import { Button, Card, Empty, Input, Popconfirm, Table, Tabs, Tooltip, type TableProps } from "antd";
import { CheckOutlined, CreditCardOutlined, DollarOutlined, SearchOutlined } from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { useConfirmCashOrder, usePlatformOrders } from "@/hooks/use-admin-data";
import { formatRupees } from "@/lib/currency";
import { formatDate } from "@/lib/dates";
import type { PlatformOrder } from "@/services/admin.service";
import { tablePagination } from "@/lib/pagination";

type OrderFilter = "ALL" | "CASH_DUE" | PlatformOrder["status"];

const isCashDue = (order: PlatformOrder) => order.paymentMethod === "COD" && order.status === "PENDING";

const FILTERS: { key: OrderFilter; label: string; matches: (order: PlatformOrder) => boolean }[] = [
  { key: "ALL", label: "All", matches: () => true },
  { key: "CASH_DUE", label: "Cash to confirm", matches: isCashDue },
  { key: "PAID", label: "Paid", matches: (order) => order.status === "PAID" },
  { key: "PROCESSING", label: "Processing", matches: (order) => order.status === "PROCESSING" },
  { key: "COMPLETED", label: "Completed", matches: (order) => order.status === "COMPLETED" },
];

function ConfirmCashButton({ order }: { order: PlatformOrder }) {
  const confirmCash = useConfirmCashOrder();
  return (
    <Popconfirm
      title="Confirm cash received?"
      description={`${formatRupees(order.totalAmount)} from ${order.user?.displayName || "this customer"}. This issues their stickers.`}
      okText="Confirm"
      onConfirm={() => confirmCash.mutateAsync(order.id)}
    >
      <Button type="primary" size="small" icon={<CheckOutlined />} loading={confirmCash.isPending}>
        Confirm cash
      </Button>
    </Popconfirm>
  );
}

const COLUMNS: TableProps<PlatformOrder>["columns"] = [
  { title: "Order", dataIndex: "id", render: (id: string) => <span className="font-semibold text-primary-text">#{id.slice(0, 8).toUpperCase()}</span> },
  {
    title: "Customer",
    key: "customer",
    render: (_, order) => (
      <>
        <span className="block font-medium text-text">{order.user?.displayName || "Unknown user"}</span>
        <Tooltip title={order.deliveryAddress} placement="topLeft">
          <span className="block max-w-[240px] truncate text-sm text-text-dim">{order.deliveryAddress || "No address"}</span>
        </Tooltip>
      </>
    ),
  },
  {
    title: "Payment",
    dataIndex: "paymentMethod",
    render: (method: PlatformOrder["paymentMethod"], order) => (
      <>
        <span className="flex items-center gap-2 text-text">
          {method === "COD" ? <DollarOutlined aria-hidden="true" /> : <CreditCardOutlined aria-hidden="true" />}
          {method === "COD" ? "Cash on delivery" : "Card"}
        </span>
        <span className="text-sm text-text-dim">
          {order.quantity} sticker{order.quantity === 1 ? "" : "s"}
        </span>
      </>
    ),
  },
  { title: "Status", dataIndex: "status", render: (status: string) => <StatusTag status={status} /> },
  { title: "Amount", dataIndex: "totalAmount", align: "right", render: (amount: number) => <span className="font-semibold text-text">{formatRupees(amount)}</span> },
  { title: "Date", dataIndex: "createdAt", render: (createdAt: string) => formatDate(createdAt) },
  {
    title: "Actions",
    key: "actions",
    align: "right",
    render: (_, order) => (isCashDue(order) ? <ConfirmCashButton order={order} /> : <span className="text-text-faint">—</span>),
  },
];

export default function OrdersPage() {
  const { data: orders = [], isLoading, isError, refetch } = usePlatformOrders();
  const [filter, setFilter] = useState<OrderFilter>("ALL");
  const [search, setSearch] = useState("");

  const searched = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return orders;
    return orders.filter((order) => order.user?.displayName?.toLowerCase().includes(term) || order.id.toLowerCase().includes(term));
  }, [orders, search]);

  const activeFilter = FILTERS.find((candidate) => candidate.key === filter) ?? FILTERS[0];
  const visible = searched.filter(activeFilter.matches);

  return (
    <AdminLayout>
      <PageHeader
        homeHref="/"
        breadcrumb={[{ title: "Management" }, { title: "Orders" }]}
        title="Sticker Orders"
        subtitle="Track sticker purchases and confirm cash-on-delivery payments."
        actions={
          <Input
            allowClear
            prefix={<SearchOutlined className="text-text-faint" />}
            placeholder="Search by order ID or customer..."
            value={search}
            onChange={(changeEvent) => setSearch(changeEvent.target.value)}
            className="!w-80"
            aria-label="Search orders"
          />
        }
      />

      <Tabs
        activeKey={filter}
        onChange={(key) => setFilter(key as OrderFilter)}
        items={FILTERS.map(({ key, label, matches }) => ({ key, label: `${label} (${searched.filter(matches).length})` }))}
      />

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          className="paklink-table"
          rowKey="id"
          columns={COLUMNS}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("orders")}
          scroll={{ x: 1000 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No orders found" /> }}
        />
      </Card>
    </AdminLayout>
  );
}
