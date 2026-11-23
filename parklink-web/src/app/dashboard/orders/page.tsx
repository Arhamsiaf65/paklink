"use client";

import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button, Card, Empty, Popconfirm, Tabs, Tooltip, type TableProps } from "antd";
import { CreditCardOutlined, DollarOutlined, ShoppingCartOutlined } from "@ant-design/icons";
import { AppTable } from "@/components/ui/app-table";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { LinkButton } from "@/components/ui/link-button";
import { OrderTracking } from "@/components/orders/order-tracking";
import { StatusTag } from "@/components/ui/status-tag";
import { deliveryStage, isAwaitingPayment, isCancellable } from "@/lib/order-tracking";
import { getApiErrorMessage } from "@/lib/api-error";
import { notify } from "@/lib/notify";
import { formatRupees } from "@/lib/currency";
import { formatDate } from "@/lib/dates";
import { cancelOrder, fetchOrderList, orderReference, type OrderStatus, type StickerOrder } from "@/services/order.service";
import { tablePagination } from "@/lib/pagination";

type OrderFilter = "ALL" | OrderStatus;

const FILTERS: { key: OrderFilter; label: string }[] = [
  { key: "ALL", label: "All" },
  { key: "PENDING", label: "Pending" },
  { key: "PAID", label: "Paid" },
  { key: "PROCESSING", label: "Processing" },
  { key: "COMPLETED", label: "Completed" },
  { key: "CANCELLED", label: "Cancelled" },
];

function CancelOrderButton({ order }: { order: StickerOrder }) {
  const queryClient = useQueryClient();
  const cancel = useMutation({
    mutationFn: () => cancelOrder(order.id),
    onSuccess: () => {
      notify.success("Order cancelled.");
      return queryClient.invalidateQueries({ queryKey: ["orders"] });
    },
    onError: (error) => notify.error(getApiErrorMessage(error, "Could not cancel the order.")),
  });
  return (
    <Popconfirm title="Cancel this order?" description="It has not been paid or printed yet. Nothing will be charged." okText="Cancel order" cancelText="Keep it" okButtonProps={{ danger: true }} onConfirm={() => cancel.mutateAsync()}>
      <Button size="small" danger loading={cancel.isPending}>
        Cancel
      </Button>
    </Popconfirm>
  );
}

const COLUMNS: TableProps<StickerOrder>["columns"] = [
  {
    title: "Order",
    dataIndex: "id",
    render: (id: string) => <span className="font-semibold text-primary-text">{orderReference(id)}</span>,
  },
  {
    title: "Item",
    dataIndex: "plan",
    render: (plan: string, order) => (
      <>
        <span className="block text-text">{plan.charAt(0) + plan.slice(1).toLowerCase()} sticker</span>
        <span className="block text-sm text-text-dim">Quantity {order.quantity}</span>
      </>
    ),
  },
  {
    title: "Delivery",
    dataIndex: "deliveryAddress",
    ellipsis: { showTitle: false },
    render: (address?: string | null) =>
      address ? (
        <Tooltip title={address} placement="topLeft">
          <span className="text-text-dim">{address}</span>
        </Tooltip>
      ) : (
        <span className="text-text-faint">—</span>
      ),
  },
  {
    title: "Payment",
    dataIndex: "paymentMethod",
    render: (method: StickerOrder["paymentMethod"]) => (
      <span className="inline-flex items-center gap-2 text-text">
        {method === "STRIPE" ? <CreditCardOutlined aria-hidden="true" /> : <DollarOutlined aria-hidden="true" />}
        {method === "STRIPE" ? "Card" : "Cash on delivery"}
      </span>
    ),
  },
  { title: "Payment", key: "payment-status", render: (_, order) => <StatusTag status={order.status} /> },
  {
    title: "Delivery",
    key: "delivery",
    render: (_, order) => {
      if (order.status === "CANCELLED" || isAwaitingPayment(order)) return <span className="text-text-faint">—</span>;
      const { label, fulfilment } = deliveryStage(order);
      return (
        <>
          <StatusTag status={fulfilment === "DELIVERED" ? "COMPLETED" : fulfilment === "DISPATCHED" ? "PROCESSING" : "PENDING"} label={label} />
          {order.trackingNumber && <span className="mt-1 block text-sm text-text-dim">{order.courier} · {order.trackingNumber}</span>}
        </>
      );
    },
  },
  {
    title: "Total",
    dataIndex: "totalAmount",
    align: "right",
    render: (amount: number) => <span className="font-semibold text-text">{formatRupees(amount)}</span>,
  },
  { title: "Created", dataIndex: "createdAt", render: (createdAt: string) => formatDate(createdAt) },
  { title: "", key: "actions", align: "right", render: (_, order) => (isCancellable(order) ? <CancelOrderButton order={order} /> : null) },
];

export default function OrdersPage() {
  const { data: orders = [], isLoading, isError, refetch } = useQuery({ queryKey: ["orders"], queryFn: fetchOrderList });
  const [filter, setFilter] = useState<OrderFilter>("ALL");

  const tabs = useMemo(
    () =>
      FILTERS.map(({ key, label }) => ({
        key,
        label: `${label} (${key === "ALL" ? orders.length : orders.filter((order) => order.status === key).length})`,
      })),
    [orders],
  );
  const visible = filter === "ALL" ? orders : orders.filter((order) => order.status === filter);

  return (
    <>
      <PageHeader
        breadcrumb={[{ title: "Shop" }, { title: "My orders" }]}
        title="My orders"
        subtitle="Your sticker purchases and their delivery progress."
        actions={
          <LinkButton href="/pricing" type="primary" size="large" icon={<ShoppingCartOutlined />}>
            Buy stickers
          </LinkButton>
        }
      />

      <Tabs activeKey={filter} onChange={(key) => setFilter(key as OrderFilter)} items={tabs} />

      <Card styles={{ body: { padding: 0 } }}>
        <AppTable
          rowKey="id"
          columns={COLUMNS}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("orders")}
          scroll={{ x: 900 }}
          expandable={{
            expandedRowRender: (order) => <OrderTracking order={order} />,
            rowExpandable: () => true,
          }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No orders yet" /> }}
        />
      </Card>
    </>
  );
}
