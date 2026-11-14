"use client";

import { useMemo, useState } from "react";
import { Card, Col, Row, Segmented, Skeleton } from "antd";
import {
  BankOutlined,
  CalendarOutlined,
  CarOutlined,
  CustomerServiceOutlined,
  FieldTimeOutlined,
  QrcodeOutlined,
  ShoppingOutlined,
  TeamOutlined,
  ThunderboltOutlined,
  UserAddOutlined,
  WalletOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { ActivityTimeline, FactGrid, KpiCard, Panel, PendingCard, RingChart, type Fact } from "@/components/dashboard";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAdminOverview } from "@/hooks/use-admin-overview";
import { PERIOD_OPTIONS, PERIOD_PHRASE, summarizePeriod, type ActivityPeriod } from "@/lib/activity-periods";
import { formatRupees } from "@/lib/currency";
import type { AdminOverview } from "@/services/overview.service";

const plural = (count: number, noun: string, pluralNoun = `${noun}s`) => `${count} ${count === 1 ? noun : pluralNoun}`;

function platformFacts({ platform, awaitingReview, today }: AdminOverview): Fact[] {
  return [
    { key: "drivers", icon: <TeamOutlined />, label: "Registered drivers", value: platform.drivers, href: "/users" },
    { key: "vehicles", icon: <CarOutlined />, label: "Vehicles", value: platform.vehicles, href: "/users" },
    { key: "stickers", icon: <QrcodeOutlined />, label: "Active stickers", value: platform.activeStickers, href: "/orders" },
    { key: "organisations", icon: <BankOutlined />, label: "Event organisers", value: platform.organisations, href: "/events" },
    { key: "live", icon: <ThunderboltOutlined />, label: "Events live today", value: today.eventsLive, href: "/events" },
    { key: "upcoming", icon: <FieldTimeOutlined />, label: "Upcoming events", value: platform.upcomingEvents, href: "/events" },
    {
      key: "queries",
      icon: <CustomerServiceOutlined />,
      label: "Unanswered queries",
      value: awaitingReview.queries,
      href: "/queries",
      highlight: awaitingReview.queries > 0,
    },
    {
      key: "incidents",
      icon: <WarningOutlined />,
      label: "Open event incidents",
      value: awaitingReview.incidents,
      href: "/events",
      highlight: awaitingReview.incidents > 0,
    },
  ];
}

function OverviewSkeleton() {
  return (
    <Row gutter={[20, 20]} aria-busy="true">
      {[0, 1, 2, 3].map((placeholder) => (
        <Col key={placeholder} xs={24} sm={12} xl={6}>
          <Skeleton.Node active className="!h-28 !w-full" />
        </Col>
      ))}
    </Row>
  );
}

export default function DashboardPage() {
  const { data: overview, isLoading, isError, refetch } = useAdminOverview();
  const [period, setPeriod] = useState<ActivityPeriod>("7d");
  const summary = useMemo(
    () => (overview ? summarizePeriod(overview.activity.days, overview.activity.liveEvents, overview.platform, period) : undefined),
    [overview, period],
  );

  return (
    <AdminLayout>
      <PageHeader
        title="Overview"
        subtitle={
          <>
            What is happening on PakLink <span className="font-semibold text-primary-text">{PERIOD_PHRASE[period]}</span>.
          </>
        }
        actions={<Segmented<ActivityPeriod> value={period} onChange={setPeriod} options={PERIOD_OPTIONS} aria-label="Period" />}
      />

      {isLoading || !overview || !summary ? (
        isError ? (
          <Card>
            <LoadFailed onRetry={() => refetch()} what="the overview" />
          </Card>
        ) : (
          <OverviewSkeleton />
        )
      ) : (
        <div className="space-y-6">
          <Row gutter={[20, 20]}>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                icon={<WalletOutlined />}
                tone="primary"
                value={formatRupees(summary.revenue)}
                label="Revenue received"
                hint={`From ${plural(summary.paidOrders, "paid order")}`}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard icon={<ShoppingOutlined />} tone="blue" value={summary.orders} label="Orders placed" hint={`${summary.paidOrders} paid`} />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                icon={<UserAddOutlined />}
                tone="green"
                value={summary.newUsers}
                label="New drivers"
                hint={`${plural(overview.platform.drivers, "account")} in total`}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                icon={<CalendarOutlined />}
                tone="amber"
                value={summary.liveEvents}
                label="Events run"
                hint={`${overview.today.eventsLive} live today`}
              />
            </Col>
          </Row>

          <Row gutter={[24, 24]} align="top">
            <Col xs={24} xl={16}>
              <Panel title="The platform right now" action={{ label: "View users", href: "/users" }} bodyPadding={0}>
                <FactGrid facts={platformFacts(overview)} />
              </Panel>
            </Col>
            <Col xs={24} xl={8}>
              <PendingCard
                title="Pending approval"
                caption="Awaiting your review"
                action={{ label: "Review", href: overview.awaitingReview.cashOrders > 0 ? "/orders" : "/events" }}
                segments={[
                  { label: overview.awaitingReview.cashOrders === 1 ? "cash order" : "cash orders", value: overview.awaitingReview.cashOrders, tone: "amber" },
                  { label: overview.awaitingReview.events === 1 ? "event" : "events", value: overview.awaitingReview.events, tone: "blue" },
                ]}
              />
            </Col>
          </Row>

          <Row gutter={[24, 24]} align="top">
            <Col xs={24} xl={16}>
              <ActivityTimeline items={overview.feed} />
            </Col>
            <Col xs={24} xl={8}>
              <RingChart
                title="Orders by status"
                icon={<ShoppingOutlined />}
                centerValue={overview.platform.totals.orders}
                segments={[
                  { label: "Paid", value: overview.platform.ordersByStatus.paid, tone: "green" },
                  { label: "Processing", value: overview.platform.ordersByStatus.processing, tone: "blue" },
                  { label: "Completed", value: overview.platform.ordersByStatus.completed, tone: "primary" },
                  { label: "Awaiting payment", value: overview.platform.ordersByStatus.pending, tone: "amber" },
                ]}
                emptyText="No orders yet."
              />
            </Col>
          </Row>
        </div>
      )}
    </AdminLayout>
  );
}
