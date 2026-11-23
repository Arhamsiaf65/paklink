"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Empty, Input, Popconfirm, Table, Tabs, Tooltip, type TableProps } from "antd";
import { CheckOutlined, CreditCardOutlined, DollarOutlined, PrinterOutlined, SearchOutlined } from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { LinkButton } from "@/components/ui/link-button";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { useConfirmCashOrder, usePlatformOrders } from "@/hooks/use-admin-data";
import { formatRupees } from "@/lib/currency";
import { formatDate } from "@/lib/dates";
import type { PlatformOrder } from "@/services/admin.service";
import { tablePagination } from "@/lib/pagination";

/** One print run handles at most this many orders (the server enforces the same limit). */
const MAX_BULK_PRINT = 50;

type OrderFilter = "ALL" | "TO_PRINT" | "TO_DISPATCH" | "ON_THE_WAY" | "CASH_DUE" | "DELIVERED";

const isCashDue = (order: PlatformOrder) => order.paymentMethod === "COD" && order.status === "PENDING";
/** Cash orders are printed and sent before the cash is collected; card orders only once paid. */
const isPrintable = (order: PlatformOrder) => order.status !== "CANCELLED" && (order.paymentMethod === "COD" || order.status !== "PENDING");
const isDelivered = (order: PlatformOrder) => order.fulfilment === "DELIVERED" || order.status === "COMPLETED";

const FILTERS: { key: OrderFilter; label: string; matches: (order: PlatformOrder) => boolean }[] = [
  { key: "ALL", label: "All", matches: () => true },
  { key: "TO_PRINT", label: "To print", matches: (order) => isPrintable(order) && order.fulfilment === "NEW" && !isDelivered(order) },
  { key: "TO_DISPATCH", label: "To dispatch", matches: (order) => order.fulfilment === "PRINTED" },
  { key: "ON_THE_WAY", label: "On the way", matches: (order) => order.fulfilment === "DISPATCHED" },
  { key: "CASH_DUE", label: "Cash to collect", matches: isCashDue },
  { key: "DELIVERED", label: "Delivered", matches: isDelivered },
];

const FULFILMENT_LABEL: Record<PlatformOrder["fulfilment"], string> = { NEW: "To print", PRINTED: "Printed", DISPATCHED: "On the way", DELIVERED: "Delivered" };

function ConfirmCashButton({ order }: { order: PlatformOrder }) {
  const confirmCash = useConfirmCashOrder();
  return (
    <Popconfirm
      title="Confirm cash received?"
      description={`${formatRupees(order.totalAmount)} from ${order.user?.displayName || "this customer"}. Their stickers then become visible to them.`}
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
  { title: "Payment status", dataIndex: "status", render: (status: string) => <StatusTag status={status} /> },
  {
    title: "Delivery",
    key: "delivery",
    render: (_, order) =>
      isPrintable(order) ? (
        <>
          <StatusTag status={isDelivered(order) ? "DELIVERED" : order.fulfilment === "NEW" ? "PENDING" : "PROCESSING"} label={isDelivered(order) ? "Delivered" : FULFILMENT_LABEL[order.fulfilment]} />
          {order.trackingNumber && <span className="mt-1 block text-sm text-text-dim">{order.courier} · {order.trackingNumber}</span>}
        </>
      ) : (
        <span className="text-text-faint">Awaiting payment</span>
      ),
  },
  { title: "Amount", dataIndex: "totalAmount", align: "right", render: (amount: number) => <span className="font-semibold text-text">{formatRupees(amount)}</span> },
  { title: "Date", dataIndex: "createdAt", render: (createdAt: string) => formatDate(createdAt) },
  {
    title: "Actions",
    key: "actions",
    align: "right",
    render: (_, order) => (
      <span className="inline-flex items-center justify-end gap-2">
        {isPrintable(order) && (
          <Tooltip title="Print stickers and manage dispatch">
            <LinkButton href={`/orders/${order.id}/print`} shape="circle" icon={<PrinterOutlined />} aria-label={`Print stickers for order ${order.id.slice(0, 8).toUpperCase()}`} />
          </Tooltip>
        )}
        {isCashDue(order) && <ConfirmCashButton order={order} />}
      </span>
    ),
  },
];

export default function OrdersPage() {
  const { data: orders = [], isLoading, isError, refetch } = usePlatformOrders();
  const [filter, setFilter] = useState<OrderFilter>("ALL");
  const [search, setSearch] = useState("");
  const router = useRouter();
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  const searched = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return orders;
    return orders.filter((order) => order.user?.displayName?.toLowerCase().includes(term) || order.id.toLowerCase().includes(term));
  }, [orders, search]);

  const activeFilter = FILTERS.find((candidate) => candidate.key === filter) ?? FILTERS[0];
  const visible = searched.filter(activeFilter.matches);
  const printableVisible = visible.filter(isPrintable).slice(0, MAX_BULK_PRINT);

  const printSelected = () => router.push(`/orders/print?ids=${selectedIds.join(",")}`);

  return (
    <AdminLayout>
      <PageHeader
        homeHref="/"
        breadcrumb={[{ title: "Management" }, { title: "Orders" }]}
        title="Sticker Orders"
        subtitle="Print each order's stickers, dispatch them and confirm cash on delivery."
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

      <div className="mb-3 flex flex-wrap items-center gap-2">
        <Button type="primary" icon={<PrinterOutlined />} disabled={selectedIds.length === 0} onClick={printSelected}>
          Print selected{selectedIds.length > 0 ? ` (${selectedIds.length})` : ""}
        </Button>
        <Button disabled={printableVisible.length === 0} onClick={() => setSelectedIds(printableVisible.map((order) => order.id))}>
          Select all shown ({printableVisible.length})
        </Button>
        {selectedIds.length > 0 && (
          <Button type="text" onClick={() => setSelectedIds([])}>
            Clear selection
          </Button>
        )}
        <span className="text-sm text-text-dim">Tick orders to print their stickers together, up to {MAX_BULK_PRINT} at a time.</span>
      </div>

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          rowSelection={{
            selectedRowKeys: selectedIds,
            onChange: (keys) => setSelectedIds(keys.map(String).slice(0, MAX_BULK_PRINT)),
            getCheckboxProps: (order) => ({ disabled: !isPrintable(order), "aria-label": `Select order ${order.id.slice(0, 8).toUpperCase()}` }),
          }}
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
