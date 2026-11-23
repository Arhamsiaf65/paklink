"use client";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { deliveryStage, isAwaitingPayment, isInProgress } from "@/lib/order-tracking";
import { fetchOrderList, orderReference } from "@/services/order.service";
import { Card, Col, Row, Segmented, Tag } from "antd";
import {
  CarOutlined,
  ExclamationCircleOutlined,
  MessageOutlined,
  PhoneOutlined,
  PlayCircleOutlined,
  PlusOutlined,
  QrcodeOutlined,
  SafetyCertificateOutlined,
  ScanOutlined,
  ShoppingCartOutlined,
  ShoppingOutlined,
  StopOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import type { ReactNode } from "react";
import {
  AttentionList,
  DayGroupedList,
  EnablePushPrompt,
  FactGrid,
  KpiCard,
  Panel,
  ProgressCard,
  RingChart,
  toneClass,
  type AttentionItem,
  type Fact,
} from "@/components/dashboard";
import { ADD_VEHICLE_HREF } from "@/constants/routes";
import { PageHeader } from "@/components/shell";
import { LinkButton } from "@/components/ui/link-button";
import { LoadFailed } from "@/components/ui/load-failed";
import {
  isOpenChat,
  summarizePeriodActivity,
  useDriverDashboard,
  type DashboardPeriod,
  type DriverDashboard,
} from "@/hooks/use-driver-dashboard";
import { formatTime } from "@/lib/dates";
import type { DriverInteraction } from "@/services/driver-dashboard.service";

const plural = (count: number, noun: string, pluralNoun = `${noun}s`) => `${count} ${count === 1 ? noun : pluralNoun}`;

function attentionItems(dashboard: DriverDashboard): AttentionItem[] {
  const items: AttentionItem[] = [];
  const [firstChat] = dashboard.openChats;
  if (firstChat?.ownerToken) {
    items.push({
      id: "chats",
      icon: <MessageOutlined />,
      tone: "red",
      title: `${plural(dashboard.openChats.length, "person", "people")} waiting for you`,
      description: "Someone scanned your sticker. Reply without sharing your number.",
      href: `/contact/o/${firstChat.ownerToken}`,
    });
  }
  if (dashboard.stickers.ready > 0) {
    items.push({
      id: "activate",
      icon: <PlayCircleOutlined />,
      tone: "amber",
      title: `${plural(dashboard.stickers.ready, "sticker")} ready to activate`,
      description: "Activate it and link it to a vehicle.",
      href: "/dashboard/stickers",
    });
  }
  if (dashboard.stickers.activeUnattached > 0) {
    items.push({
      id: "attach",
      icon: <QrcodeOutlined />,
      tone: "amber",
      title: `${plural(dashboard.stickers.activeUnattached, "active sticker")} not on a vehicle`,
      description: "Scans cannot reach you until it is linked to a car.",
      href: "/dashboard/stickers",
    });
  }
  if (dashboard.vehicles === 0) {
    items.push({
      id: "add-vehicle",
      icon: <PlusOutlined />,
      tone: "blue",
      title: "Add your first vehicle",
      description: "Register your car to protect it with a PakLink sticker.",
      href: "/dashboard/assets",
    });
  } else if (dashboard.vehiclesWithoutSticker > 0 && dashboard.stickers.ready === 0) {
    items.push({
      id: "order",
      icon: <ShoppingCartOutlined />,
      tone: "blue",
      title: `${plural(dashboard.vehiclesWithoutSticker, "vehicle")} without a sticker`,
      description: "Order a sticker so people can reach you.",
      href: "/pricing",
    });
  }
  return items;
}

const INTERACTION_LABELS: Record<DriverInteraction["type"], { label: string; icon: ReactNode }> = {
  MESSAGE: { label: "Anonymous message", icon: <MessageOutlined /> },
  CALL: { label: "Call request", icon: <PhoneOutlined /> },
  EVENT_INCIDENT: { label: "Event incident report", icon: <WarningOutlined /> },
};

function ActivityRow({ interaction }: { interaction: DriverInteraction }) {
  const { label, icon } = INTERACTION_LABELS[interaction.type];
  const open = isOpenChat(interaction);
  const plate = interaction.sticker?.asset?.vehicle?.registrationNumber ?? interaction.sticker?.asset?.name;

  return (
    <div className="flex items-center gap-4">
      <span
        className={`${toneClass(open ? "red" : "primary")} tone-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg`}
        aria-hidden="true"
      >
        {icon}
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-text truncate">
          {label}
          {plate && <span className="text-text-dim font-normal"> · {plate}</span>}
        </p>
        <p className="text-sm text-text-dim">
          {formatTime(interaction.createdAt)}
          {interaction.sticker && <> · sticker {interaction.sticker.code}</>}
        </p>
      </div>
      {open && interaction.ownerToken ? (
        <LinkButton type="primary" href={`/contact/o/${interaction.ownerToken}`} className="shrink-0">
          Reply
        </LinkButton>
      ) : (
        <Tag className="!m-0 shrink-0">{interaction.status === "ACTIVE" ? "Expired" : interaction.status}</Tag>
      )}
    </div>
  );
}

const PERIOD_OPTIONS: { value: DashboardPeriod; label: string }[] = [
  { value: "7d", label: "Last 7 days" },
  { value: "30d", label: "Last 30 days" },
  { value: "all", label: "All time" },
];

const PERIOD_PHRASE: Record<DashboardPeriod, string> = { "7d": "in the last 7 days", "30d": "in the last 30 days", all: "since you joined" };

function protectionFacts(dashboard: DriverDashboard): Fact[] {
  const [firstChat] = dashboard.openChats;
  const pendingOrders = dashboard.pendingOrders.cashDue + dashboard.pendingOrders.cardProcessing;
  return [
    { key: "vehicles", icon: <CarOutlined />, label: "Vehicles", value: dashboard.vehicles, href: "/dashboard/assets" },
    {
      key: "unprotected",
      icon: <ExclamationCircleOutlined />,
      label: "Without a sticker",
      value: dashboard.vehiclesWithoutSticker,
      href: "/dashboard/stickers",
      highlight: dashboard.vehiclesWithoutSticker > 0,
    },
    { key: "active", icon: <SafetyCertificateOutlined />, label: "Active stickers", value: dashboard.stickers.active, href: "/dashboard/stickers" },
    {
      key: "ready",
      icon: <PlayCircleOutlined />,
      label: "Ready to activate",
      value: dashboard.stickers.ready,
      href: "/dashboard/stickers",
      highlight: dashboard.stickers.ready > 0,
    },
    {
      key: "chats",
      icon: <MessageOutlined />,
      label: "Waiting for your reply",
      value: dashboard.openChats.length,
      href: firstChat?.ownerToken ? `/contact/o/${firstChat.ownerToken}` : "/dashboard/activity",
      highlight: dashboard.openChats.length > 0,
    },
    { key: "orders", icon: <ShoppingOutlined />, label: "Orders on the way", value: pendingOrders, href: "/dashboard/orders" },
    { key: "scans-today", icon: <ScanOutlined />, label: "Scans today", value: dashboard.scansToday, href: "/dashboard/activity" },
    { key: "lost", icon: <StopOutlined />, label: "Lost or disabled", value: dashboard.stickers.lost, href: "/dashboard/stickers" },
  ];
}

/** The newest sticker order that has not arrived yet: where it is, and a way to follow it. */
function OrderInProgressBanner() {
  const { data: orders = [] } = useQuery({ queryKey: ["orders"], queryFn: fetchOrderList });
  const order = orders.find(isInProgress);
  if (!order) return null;

  const stage = isAwaitingPayment(order) ? "Waiting for payment" : deliveryStage(order).label;
  const detail = order.trackingNumber ? `${order.courier} · Tracking ${order.trackingNumber}` : "We will update you here at every step.";

  return (
    <Card className="!mb-6" styles={{ body: { padding: 16 } }}>
      <div className="flex flex-wrap items-center gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-primary-soft text-xl text-primary-text" aria-hidden="true">
          <ShoppingOutlined />
        </span>
        <div className="min-w-0 flex-1">
          <p className="m-0 font-semibold text-text">
            Your sticker order {orderReference(order.id)}: {stage}
          </p>
          <p className="m-0 text-sm text-text-dim">{detail}</p>
        </div>
        <LinkButton href="/dashboard/orders">Track order</LinkButton>
      </div>
    </Card>
  );
}

function DashboardSkeleton() {
  return (
    <Row gutter={[20, 20]} aria-busy="true">
      {[0, 1, 2, 3].map((placeholder) => (
        <Col key={placeholder} xs={24} sm={12} xl={6}>
          <div className="h-28 w-full animate-pulse rounded-lg bg-line" role="presentation" />
        </Col>
      ))}
    </Row>
  );
}

export default function DriverDashboardPage() {
  const { data: dashboard, isLoading, isError, refetch } = useDriverDashboard();
  const [period, setPeriod] = useState<DashboardPeriod>("7d");
  const activity = useMemo(() => (dashboard ? summarizePeriodActivity(dashboard.interactions, period) : undefined), [dashboard, period]);
  const coverage = dashboard && dashboard.vehicles > 0 ? Math.round((dashboard.vehiclesWithSticker / dashboard.vehicles) * 100) : 0;

  return (
    <>
      <PageHeader
        title="Dashboard"
        subtitle={
          <>
            What is happening with your vehicles <span className="font-semibold text-primary-text">{PERIOD_PHRASE[period]}</span>.
          </>
        }
        actions={
          <>
            <Segmented<DashboardPeriod> value={period} onChange={setPeriod} options={PERIOD_OPTIONS} aria-label="Period" />
            <LinkButton href={ADD_VEHICLE_HREF} icon={<PlusOutlined />} type="primary">
              Add vehicle
            </LinkButton>
          </>
        }
      />

      <EnablePushPrompt className="!mb-6" />
      <OrderInProgressBanner />

      {isLoading || !dashboard || !activity ? (
        isError ? (
          <Card>
            <LoadFailed onRetry={refetch} what="your dashboard" />
          </Card>
        ) : (
          <DashboardSkeleton />
        )
      ) : (
        <div className="space-y-6">
          <Row gutter={[20, 20]}>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard icon={<ScanOutlined />} tone="primary" value={activity.scans} label="Scans" hint={`${dashboard.scansToday} today`} />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                icon={<MessageOutlined />}
                tone="blue"
                value={activity.messages}
                label="Messages"
                hint={dashboard.openChats.length > 0 ? `${dashboard.openChats.length} waiting for you` : "Nobody waiting"}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                icon={<SafetyCertificateOutlined />}
                tone="green"
                value={dashboard.vehiclesWithSticker}
                label="Protected vehicles"
                hint={`of ${plural(dashboard.vehicles, "vehicle")}`}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                icon={<QrcodeOutlined />}
                tone="amber"
                value={dashboard.stickers.active}
                label="Active stickers"
                hint={`${dashboard.stickers.ready} ready to activate`}
              />
            </Col>
          </Row>

          <Row gutter={[24, 24]} align="top">
            <Col xs={24} xl={16}>
              <Panel title="Your protection right now" action={{ label: "My vehicles", href: "/dashboard/assets" }} bodyPadding={0}>
                <FactGrid facts={protectionFacts(dashboard)} />
              </Panel>
            </Col>
            <Col xs={24} xl={8}>
              <ProgressCard
                title="Coverage"
                icon={<SafetyCertificateOutlined />}
                value={`${coverage}%`}
                caption={dashboard.vehicles > 0 ? `${dashboard.vehiclesWithSticker} of ${plural(dashboard.vehicles, "vehicle")} protected` : "No vehicles yet"}
                percent={coverage}
                emphasis={coverage < 100 ? "attention" : "good"}
                action={
                  dashboard.vehicles === 0
                    ? { label: "Add one", href: ADD_VEHICLE_HREF }
                    : coverage < 100
                      ? { label: "Attach sticker", href: "/dashboard/stickers" }
                      : { label: "Stickers", href: "/dashboard/stickers" }
                }
                footnote={coverage === 100 ? "Every vehicle can be reached through its sticker." : "Vehicles without an active sticker cannot be reached."}
              />
            </Col>
          </Row>

          <Row gutter={[24, 24]} align="top">
            <Col xs={24} xl={16}>
              <Panel title="Recent activity" action={{ label: "View all", href: "/dashboard/activity" }} bodyPadding={0}>
                <DayGroupedList
                  items={dashboard.recentActivity.slice(0, 6)}
                  getDate={(interaction) => interaction.createdAt}
                  getKey={(interaction) => interaction.id}
                  renderItem={(interaction) => <ActivityRow interaction={interaction} />}
                  emptyText="No scans yet. When someone scans your sticker, it shows up here."
                />
              </Panel>
            </Col>
            <Col xs={24} xl={8} className="space-y-6">
              <AttentionList items={attentionItems(dashboard)} allClearText="All set. Your vehicles are protected." />
              <RingChart
                title="Stickers by status"
                icon={<QrcodeOutlined />}
                centerValue={dashboard.stickers.total}
                segments={[
                  { label: "Active", value: dashboard.stickers.active, tone: "green" },
                  { label: "Ready to activate", value: dashboard.stickers.ready, tone: "amber" },
                  { label: "Lost or disabled", value: dashboard.stickers.lost, tone: "red" },
                ]}
                emptyText="No stickers yet."
              />
            </Col>
          </Row>
        </div>
      )}
    </>
  );
}
