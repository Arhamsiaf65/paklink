"use client";

import { useParams } from "next/navigation";
import { Alert, Button, Skeleton } from "antd";
import { ArrowLeftOutlined, PrinterOutlined } from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { FulfilmentPanel } from "@/components/stickers/fulfilment-panel";
import { StickerSheet } from "@/components/stickers/sticker-sheet";
import { LinkButton } from "@/components/ui/link-button";
import { LoadFailed } from "@/components/ui/load-failed";
import { useOrderStickers } from "@/hooks/use-admin-data";

export default function PrintStickersPage() {
  const { orderId } = useParams<{ orderId: string }>();
  const { data, isLoading, isError, refetch } = useOrderStickers(orderId);
  const hasStickers = !!data && data.stickers.length > 0;

  return (
    <AdminLayout>
      <PageHeader
        homeHref="/"
        className="print-hidden"
        breadcrumb={[{ title: "Management" }, { title: "Orders", href: "/orders" }, { title: "Print stickers" }]}
        title="Print stickers"
        subtitle="Print in the design the customer chose, then mark the order printed and dispatch it. The first page is the packing slip."
        actions={
          <>
            <LinkButton href="/orders" icon={<ArrowLeftOutlined />}>
              Back to orders
            </LinkButton>
            <Button type="primary" icon={<PrinterOutlined />} disabled={!hasStickers} onClick={() => window.print()}>
              Print
            </Button>
          </>
        }
      />

      {isLoading && <Skeleton active paragraph={{ rows: 8 }} />}
      {isError && <LoadFailed onRetry={() => refetch()} what="this order's stickers" />}
      {data && !hasStickers && (
        <Alert
          type="info"
          showIcon
          title="No stickers yet"
          description="A card order gets its stickers once the payment is confirmed. Cash orders have theirs straight away."
        />
      )}
      {data && hasStickers && (
        <>
          <FulfilmentPanel order={data.order} />
          <StickerSheet {...data} />
        </>
      )}
    </AdminLayout>
  );
}
