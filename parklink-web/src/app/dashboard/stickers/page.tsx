"use client";

import { useMemo, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { App, Button, Card, Col, Dropdown, Empty, Form, Modal, Row, Select, Skeleton, Tabs, type MenuProps } from "antd";
import {
  CarOutlined,
  DisconnectOutlined,
  LinkOutlined,
  MoreOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  ShoppingCartOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { PageHeader } from "@/components/shell";
import { LinkButton } from "@/components/ui/link-button";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { appUrl } from "@/lib/app-url";
import { ADD_VEHICLE_HREF } from "@/constants/routes";
import { useAssets } from "@/hooks/use-assets";
import { useActivateSticker, useAttachSticker, useDetachSticker, useReportSticker, useStickers } from "@/hooks/use-stickers";
import type { Sticker } from "@/services/sticker.service";
import { OrderTracking } from "@/components/orders/order-tracking";
import { isInProgress } from "@/lib/order-tracking";
import { fetchOrderList, orderReference } from "@/services/order.service";
import { useQuery } from "@tanstack/react-query";
import { usePagedItems } from "@/hooks/use-paged-items";
import { ListPagination } from "@/components/ui/list-pagination";

type StatusFilter = "ALL" | "ACTIVE" | "AVAILABLE" | "LOST";

const matchesFilter = (sticker: Sticker, filter: StatusFilter) =>
  filter === "ALL" ||
  (filter === "LOST" ? sticker.status === "REPORTED" || sticker.status === "INACTIVE" : sticker.status === filter);

/** A sticker whose parcel has not arrived yet cannot be activated: there is nothing to stick on the car. */
const isStillInTransit = (sticker: Sticker) => !!sticker.order && sticker.order.fulfilment !== "DELIVERED" && sticker.order.status !== "COMPLETED";

const TRANSIT_LABEL = { NEW: "Being prepared", PRINTED: "Packing", DISPATCHED: "On the way", DELIVERED: "Delivered" } as const;

function StickerCard({ sticker, onAttach }: { sticker: Sticker; onAttach: (sticker: Sticker) => void }) {
  const { modal } = App.useApp();
  const activate = useActivateSticker();
  const detach = useDetachSticker();
  const report = useReportSticker();

  const actions: MenuProps["items"] = [
    sticker.status === "AVAILABLE" && !isStillInTransit(sticker) && {
      key: "activate",
      icon: <PlayCircleOutlined />,
      label: "Activate Sticker",
      onClick: () => activate.mutate(sticker.id),
    },
    sticker.status === "ACTIVE" && !sticker.asset && {
      key: "attach",
      icon: <LinkOutlined />,
      label: "Attach Asset",
      onClick: () => onAttach(sticker),
    },
    sticker.asset && {
      key: "detach",
      icon: <DisconnectOutlined />,
      label: "Detach Asset",
      onClick: () =>
        modal.confirm({
          title: "Detach this sticker?",
          content: "Scans will no longer reach you about this vehicle until you attach it again.",
          okText: "Detach",
          onOk: () => detach.mutateAsync(sticker.id),
        }),
    },
    { type: "divider" as const },
    {
      key: "report",
      icon: <WarningOutlined />,
      label: "Report Lost/Stolen",
      danger: true,
      onClick: () =>
        modal.confirm({
          title: "Report this sticker as lost or stolen?",
          content: "It will be deactivated straight away and can no longer be used to contact you.",
          okText: "Report",
          okButtonProps: { danger: true },
          onOk: () => report.mutateAsync(sticker.id),
        }),
    },
  ].filter(Boolean) as MenuProps["items"];

  return (
    <Card className="h-full" styles={{ body: { padding: 20 } }}>
      <div className="flex gap-4">
        <div className="relative h-24 w-24 shrink-0 rounded-md border border-line bg-white p-2">
          <QRCodeSVG value={appUrl(`/scan/${sticker.code}`)} width="100%" height="100%" level="H" fgColor="#000000" bgColor="#ffffff" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-2">
            {isStillInTransit(sticker) ? <StatusTag status="PROCESSING" label={TRANSIT_LABEL[sticker.order!.fulfilment]} /> : <StatusTag status={sticker.status} />}
            <Dropdown menu={{ items: actions }} trigger={["click"]} placement="bottomRight">
              <Button type="text" size="small" icon={<MoreOutlined />} aria-label="Sticker actions" className="-mr-1 -mt-1" />
            </Dropdown>
          </div>
          <h3 className="mt-2 font-mono text-base font-semibold text-text truncate">{sticker.code}</h3>
          <p className="text-sm text-text-dim">{sticker.plan.charAt(0) + sticker.plan.slice(1).toLowerCase()} plan</p>
        </div>
      </div>

      {isStillInTransit(sticker) && (
        <p className="mb-0 mt-4 rounded-md border border-line bg-paper px-3 py-2.5 text-sm text-text-dim">
          {sticker.order!.trackingNumber ? `${sticker.order!.courier} · Tracking ${sticker.order!.trackingNumber}. ` : ""}
          You can activate it once it arrives.
        </p>
      )}

      {sticker.asset && (
        <div className="mt-4 flex items-center gap-3 rounded-md border border-line bg-paper px-3 py-2.5">
          <CarOutlined className="text-lg text-primary-text" aria-hidden="true" />
          <div className="min-w-0">
            <p className="text-xs text-text-faint">Attached Asset</p>
            <p className="text-sm font-medium text-text truncate">{sticker.asset.vehicle?.registrationNumber || sticker.asset.name}</p>
          </div>
        </div>
      )}
    </Card>
  );
}

function AttachModal({ sticker, onClose }: { sticker: Sticker | null; onClose: () => void }) {
  const { data: assets = [], isLoading: assetsLoading } = useAssets();
  const hasNoVehicles = !assetsLoading && assets.length === 0;
  const attach = useAttachSticker();
  const { data: stickers = [] } = useStickers();
  const [assetId, setAssetId] = useState<string>();
  // One vehicle carries one sticker: vehicles that already have one cannot be picked.
  const vehiclesWithSticker = useMemo(() => new Set(stickers.map((candidate) => candidate.assetId).filter(Boolean)), [stickers]);

  const close = () => {
    setAssetId(undefined);
    onClose();
  };

  const submit = async () => {
    if (!sticker || !assetId) return;
    await attach.mutateAsync({ stickerId: sticker.id, assetId });
    close();
  };

  return (
    <Modal
      title="Attach to a vehicle"
      open={sticker !== null}
      onCancel={close}
      okText="Attach"
      okButtonProps={{ disabled: !assetId, loading: attach.isPending }}
      onOk={submit}
      // With no vehicle to pick, the only useful step is adding one.
      footer={hasNoVehicles ? null : undefined}
      destroyOnHidden
    >
      {hasNoVehicles ? (
        <div className="flex flex-col items-center py-4 text-center">
          <span className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-primary-soft text-2xl text-primary-text" aria-hidden="true">
            <CarOutlined />
          </span>
          <p className="mt-4 font-semibold text-text">You haven&apos;t added a vehicle yet</p>
          <p className="mt-1 max-w-sm text-text-dim">Add the car this sticker goes on, then come back here to attach it.</p>
          <LinkButton href={ADD_VEHICLE_HREF} type="primary" icon={<PlusOutlined />} className="!mt-5">
            Add a vehicle
          </LinkButton>
        </div>
      ) : (
        <>
          <p className="mb-4 text-text-dim">Pick the vehicle this sticker is on. Anyone who scans it can then reach you about that vehicle.</p>
          <Form layout="vertical">
            <Form.Item label="Vehicle" htmlFor="attach-asset" className="!mb-0">
              <Select
                id="attach-asset"
                placeholder="Choose a vehicle"
                value={assetId}
                onChange={setAssetId}
                options={assets.map((asset) => ({
                  value: asset.id,
                  disabled: vehiclesWithSticker.has(asset.id),
                  label: `${asset.vehicle?.registrationNumber || asset.name} (${asset.type})${vehiclesWithSticker.has(asset.id) ? " · already has a sticker" : ""}`,
                }))}
                loading={assetsLoading}
              />
            </Form.Item>
          </Form>
        </>
      )}
    </Modal>
  );
}

export default function StickersPage() {
  const { data: stickers = [], isLoading, isError, refetch } = useStickers();
  const [filter, setFilter] = useState<StatusFilter>("ALL");
  const [attaching, setAttaching] = useState<Sticker | null>(null);
  const { data: orders = [] } = useQuery({ queryKey: ["orders"], queryFn: fetchOrderList });
  const ordersInProgress = useMemo(() => orders.filter(isInProgress), [orders]);

  const tabs = useMemo(() => {
    const count = (value: StatusFilter) => stickers.filter((sticker) => matchesFilter(sticker, value)).length;
    return [
      { key: "ALL", label: `All (${count("ALL")})` },
      { key: "ACTIVE", label: `Active (${count("ACTIVE")})` },
      { key: "AVAILABLE", label: `Ready to activate (${count("AVAILABLE")})` },
      { key: "LOST", label: `Lost or disabled (${count("LOST")})` },
    ];
  }, [stickers]);

  const visible = useMemo(() => stickers.filter((sticker) => matchesFilter(sticker, filter)), [stickers, filter]);
  const { pageItems: pagedStickers, pagination } = usePagedItems(visible, "stickers", { pageSize: 9, pageSizeOptions: [9, 18, 36] });
  const buyButton = (
    <LinkButton href="/pricing" type="primary" size="large" icon={<ShoppingCartOutlined />}>
      Buy stickers
    </LinkButton>
  );

  return (
    <>
      <PageHeader
        breadcrumb={[{ title: "Protection" }, { title: "My stickers" }]}
        title="My stickers"
        subtitle="Your PakLink QR stickers and the vehicles they protect."
        actions={buyButton}
      />

      {ordersInProgress.length > 0 && (
        <Card className="!mb-6" title="Your sticker orders on their way" styles={{ body: { padding: 20 } }}>
          <ul className="m-0 list-none space-y-5 p-0">
            {ordersInProgress.map((order) => (
              <li key={order.id}>
                <p className="mb-2 font-semibold text-text">
                  {orderReference(order.id)} · {order.quantity} × {order.plan.charAt(0) + order.plan.slice(1).toLowerCase()} sticker{order.quantity === 1 ? "" : "s"}
                </p>
                <OrderTracking order={order} />
              </li>
            ))}
          </ul>
        </Card>
      )}

      <Tabs activeKey={filter} onChange={(key) => setFilter(key as StatusFilter)} items={tabs} />

      {isLoading ? (
        <Row gutter={[24, 24]}>
          {[0, 1, 2].map((placeholder) => (
            <Col key={placeholder} xs={24} md={12} xl={8}>
              <Card>
                <Skeleton active avatar={{ shape: "square", size: 96 }} paragraph={{ rows: 2 }} />
              </Card>
            </Col>
          ))}
        </Row>
      ) : visible.length > 0 ? (
        <>
          <Row gutter={[24, 24]}>
            {pagedStickers.map((sticker) => (
              <Col key={sticker.id} xs={24} md={12} xl={8}>
                <StickerCard sticker={sticker} onAttach={setAttaching} />
              </Col>
            ))}
          </Row>
          <ListPagination {...pagination} />
        </>
      ) : (
        isError ? (
          <Card>
            <LoadFailed onRetry={() => refetch()} what="your stickers" />
          </Card>
        ) : (
          <Card>
            <Empty
              className="!py-8"
              description={filter === "ALL" ? "No stickers yet. Buy one to get started." : "No stickers with this status."}
            >
              {filter === "ALL" && buyButton}
            </Empty>
          </Card>
        )
      )}

      <AttachModal sticker={attaching} onClose={() => setAttaching(null)} />
    </>
  );
}
