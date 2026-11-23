"use client";

import { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Alert, Button, Skeleton, Switch } from "antd";
import { ArrowLeftOutlined, CheckOutlined, PrinterOutlined } from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { StickerSheet } from "@/components/stickers/sticker-sheet";
import { LinkButton } from "@/components/ui/link-button";
import { LoadFailed } from "@/components/ui/load-failed";
import { useBulkOrderStickers, useMarkOrdersPrinted } from "@/hooks/use-admin-data";

function BulkPrintContent() {
  const searchParams = useSearchParams();
  const orderIds = useMemo(() => (searchParams.get("ids") ?? "").split(",").filter(Boolean), [searchParams]);
  const { data, isLoading, isError, refetch } = useBulkOrderStickers(orderIds);
  const markPrinted = useMarkOrdersPrinted();
  // Packing orders together saves paper; a page per order makes it easy to hand each customer's sheet to whoever packs it.
  const [pagePerOrder, setPagePerOrder] = useState(false);

  const printable = (data?.orders ?? []).filter((printout) => printout.stickers.length > 0);
  const withoutStickers = (data?.orders ?? []).length - printable.length;
  const stickerCount = printable.reduce((total, printout) => total + printout.stickers.length, 0);

  return (
    <>
      <PageHeader
        homeHref="/"
        className="print-hidden"
        breadcrumb={[{ title: "Management" }, { title: "Orders", href: "/orders" }, { title: "Print stickers" }]}
        title="Print selected orders"
        subtitle={`${printable.length} order${printable.length === 1 ? "" : "s"}, ${stickerCount} sticker${stickerCount === 1 ? "" : "s"}. Each order has its packing slip, then its stickers in the design its customer chose.`}
        actions={
          <>
            <label className="flex items-center gap-2 text-sm text-text-dim">
              <Switch size="small" checked={pagePerOrder} onChange={setPagePerOrder} aria-label="Start each order on a new page" />
              New page per order
            </label>
            <LinkButton href="/orders" icon={<ArrowLeftOutlined />}>
              Back to orders
            </LinkButton>
            <Button icon={<CheckOutlined />} disabled={printable.length === 0} loading={markPrinted.isPending} onClick={() => markPrinted.mutate(printable.map((printout) => printout.order.id))}>
              Mark all as printed
            </Button>
            <Button type="primary" icon={<PrinterOutlined />} disabled={printable.length === 0} onClick={() => window.print()}>
              Print
            </Button>
          </>
        }
      />

      {orderIds.length === 0 && <Alert type="info" showIcon title="No orders chosen" description="Go back to Sticker Orders and tick the orders to print." />}
      {isLoading && <Skeleton active paragraph={{ rows: 8 }} />}
      {isError && <LoadFailed onRetry={() => refetch()} what="these orders" />}
      {withoutStickers > 0 && (
        <Alert className="print-hidden !mb-4" type="warning" showIcon title={`${withoutStickers} selected order${withoutStickers === 1 ? " has" : "s have"} no stickers yet`} description="Card orders get their stickers once paid. They are left out of this sheet." />
      )}
      <div className={pagePerOrder ? "sticker-run sticker-run--page-per-order" : "sticker-run"}>
        {printable.map((printout) => (
          <div key={printout.order.id} className="sticker-order">
            <StickerSheet {...printout} />
          </div>
        ))}
      </div>
    </>
  );
}

export default function BulkPrintPage() {
  return (
    <AdminLayout>
      <Suspense fallback={<Skeleton active paragraph={{ rows: 8 }} />}>
        <BulkPrintContent />
      </Suspense>
    </AdminLayout>
  );
}
