"use client";

import { BriefingCard } from "@/components/ai/briefing-card";
import { useParams } from "next/navigation";
import { Button, Card, Col, Result, Row, Skeleton, Tag } from "antd";
import {
  AlertOutlined,
  BulbOutlined,
  CarOutlined,
  DollarOutlined,
  ExportOutlined,
  LoginOutlined,
  ReloadOutlined,
  SafetyOutlined,
  ScanOutlined,
  WarningOutlined,
} from "@ant-design/icons";
import {
  AttentionList,
  DayGroupedList,
  Panel,
  PendingCard,
  RingChart,
  MetricPanel,
  toneClass,
  type AttentionItem,
  type Tone,
} from "@/components/dashboard";
import { EventPageHeader } from "@/components/events/event-page-header";
import { LinkButton } from "@/components/ui/link-button";
import { SeverityTag, StatusTag } from "@/components/ui/status-tag";
import { useConfirmEventPayment, useStartEventCheckout } from "@/hooks/use-event-payment";
import { useEventDashboard } from "@/hooks/use-event-dashboard";
import { getApiErrorMessage } from "@/lib/api-error";
import { formatRupees } from "@/lib/currency";
import { formatDateRange, formatTime } from "@/lib/dates";
import type { EventDashboard, RecentEntry, RecentIncident } from "@/services/event-dashboard.service";

const SEVERITY_TONES: Record<RecentIncident["severity"], Tone> = {
  LOW: "green",
  MEDIUM: "amber",
  HIGH: "red",
  CRITICAL: "red",
};

const plural = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

type FeedItem =
  | { kind: "entry"; id: string; at: string; entry: RecentEntry }
  | { kind: "incident"; id: string; at: string; incident: RecentIncident };

/** Gate entries and incident reports, newest first, as one live feed. */
function liveFeed({ recentEntries, recentIncidents }: EventDashboard): FeedItem[] {
  const entries: FeedItem[] = recentEntries.flatMap((entry) =>
    entry.entryTime ? [{ kind: "entry" as const, id: `entry-${entry.id}`, at: entry.entryTime, entry }] : [],
  );
  const incidents: FeedItem[] = recentIncidents.map((incident) => ({
    kind: "incident" as const,
    id: `incident-${incident.id}`,
    at: incident.createdAt,
    incident,
  }));
  return [...entries, ...incidents].sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime());
}

function FeedRow({ item }: { item: FeedItem }) {
  if (item.kind === "entry") {
    return (
      <div className="flex items-center gap-4">
        <span className={`${toneClass("green")} tone-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg`} aria-hidden="true">
          <LoginOutlined />
        </span>
        <div className="flex-1 min-w-0">
          <p className="font-medium text-text">{item.entry.plateNumber} Entered</p>
          <p className="text-sm text-text-dim">
            {formatTime(item.at)}{item.entry.slot ? ` · space ${item.entry.slot.label}` : ""}
          </p>
        </div>
        <Tag color="success" className="!m-0">
          Inside
        </Tag>
      </div>
    );
  }

  const resolved = item.incident.status === "RESOLVED";
  return (
    <div className="flex items-center gap-4">
      <span
        className={`${toneClass(resolved ? "primary" : SEVERITY_TONES[item.incident.severity])} tone-tile flex h-10 w-10 shrink-0 items-center justify-center rounded-md text-lg`}
        aria-hidden="true"
      >
        <WarningOutlined />
      </span>
      <div className="flex-1 min-w-0">
        <p className="font-medium text-text truncate">Incident · {item.incident.eventVehicle.plateNumber}{item.incident.eventVehicle.slot ? ` (${item.incident.eventVehicle.slot.label})` : ""}</p>
        <p className="text-sm text-text-dim truncate">
          {formatTime(item.at)} · {item.incident.description}
        </p>
      </div>
      {resolved ? (
        <StatusTag status="RESOLVED" />
      ) : (
        <SeverityTag severity={item.incident.severity} />
      )}
    </div>
  );
}

function attentionItems({ event, stats }: EventDashboard, eventPath: string): AttentionItem[] {
  const items: AttentionItem[] = [];
  if (event.paymentStatus !== "PAID") {
    items.push({
      id: "payment",
      icon: <DollarOutlined />,
      tone: "amber",
      title: event.paymentMethod === "COD" ? "Waiting for cash payment approval" : "Payment needed to go live",
      description: `${formatRupees(event.price)} · the event goes live once it is paid.`,
      href: eventPath,
    });
  }
  if (stats.escalatedIncidents > 0) {
    items.push({
      id: "escalated",
      icon: <SafetyOutlined />,
      tone: "red",
      title: plural(stats.escalatedIncidents, "escalated incident"),
      description: "The driver could not be reached. Send security.",
      href: `${eventPath}/incidents`,
    });
  }
  if (stats.available === 0 && stats.capacity > 0) {
    items.push({
      id: "full",
      icon: <CarOutlined />,
      tone: "red",
      title: "The parking is full",
      description: "No free space is left. Cars can only enter once another leaves.",
      href: `${eventPath}/parking`,
    });
  }
  if (stats.unverifiedContacts > 0) {
    items.push({
      id: "unverified-contacts",
      icon: <ScanOutlined />,
      tone: "amber",
      title: `${plural(stats.unverifiedContacts, "car")} with an unconfirmed driver number`,
      description: "Admitted by organiser override; the driver may not be reachable.",
      href: `${eventPath}/vehicles`,
    });
  }
  if (stats.vipsExpected > 0) {
    items.push({
      id: "vips",
      icon: <CarOutlined />,
      tone: "blue",
      title: `${plural(stats.vipsExpected, "pre-registered car")} expected`,
      description: "VIPs and drivers who registered by QR code; the gate admits them with one tap.",
      href: `${eventPath}/vehicles`,
    });
  }
  return items;
}

export default function EventDashboardPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const eventPath = `/dashboard/events/${eventId}`;

  const { data, isLoading, isError, error, refetch, isRefetching } = useEventDashboard(eventId);
  const { isConfirmingPayment } = useConfirmEventPayment(eventId, refetch);
  const { startCheckout, isStartingCheckout } = useStartEventCheckout(eventId);

  if (isError) {
    return (
      <Card>
        <Result
          status="warning"
          title={getApiErrorMessage(error, "Could not load this event.")}
          extra={<Button onClick={() => refetch()}>Try again</Button>}
        />
      </Card>
    );
  }

  const event = data?.event;
  const actions = event && (
    <>
      {event.paymentMethod === "STRIPE" && event.paymentStatus !== "PAID" && (
        <Button type="primary" size="large" icon={<DollarOutlined />} loading={isStartingCheckout} onClick={startCheckout}>
          Pay now to go live
        </Button>
      )}
      <LinkButton href={`/event/${event.publicToken}`} size="large" target="_blank" icon={<ExportOutlined />}>
        Public portal
      </LinkButton>
    </>
  );

  return (
    <>
      <EventPageHeader
        eventId={eventId}
        subtitle={
          event && (
            <>
              {formatDateRange(event.startsAt, event.endsAt)}
              {event.description && <span className="block text-sm text-text-faint mt-1">{event.description}</span>}
            </>
          )
        }
        actions={actions}
      />

      {isLoading || !data || isConfirmingPayment ? (
        <Card>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      ) : (
        <EventOverview eventId={eventId} data={data} eventPath={eventPath} onRefresh={() => refetch()} isRefreshing={isRefetching} />
      )}
    </>
  );
}

interface EventOverviewProps {
  eventId: string;
  data: EventDashboard;
  eventPath: string;
  onRefresh: () => void;
  isRefreshing: boolean;
}

function EventOverview({ eventId, data, eventPath, onRefresh, isRefreshing }: EventOverviewProps) {
  const { stats, summary } = data;
  const openIncidents = stats.totalIncidents - stats.resolvedIncidents;
  const occupancyRate = stats.capacity > 0 ? Math.round((stats.occupied / stats.capacity) * 100) : 0;

  return (
    <div className="space-y-6">
      <BriefingCard eventId={eventId} />

      <MetricPanel
        metrics={[
          {
            key: "occupied",
            icon: <CarOutlined />,
            label: "Parked now",
            value: stats.occupied,
            hint: `of ${stats.capacity} spaces · ${stats.available} free`,
            href: `${eventPath}/parking`,
            linkLabel: "Parking",
          },
          {
            key: "entered",
            icon: <LoginOutlined />,
            label: "Cars so far",
            value: stats.totalEntries,
            hint: `${stats.exited} have left`,
            href: `${eventPath}/gate`,
            linkLabel: "Gate",
          },
          {
            key: "open-incidents",
            icon: <AlertOutlined />,
            label: "Open incidents",
            value: openIncidents,
            hint: `of ${stats.totalIncidents} reported`,
            href: `${eventPath}/incidents`,
            linkLabel: "Incidents",
            needsAction: openIncidents > 0,
          },
          {
            key: "escalated",
            icon: <SafetyOutlined />,
            label: "Escalated",
            value: stats.escalatedIncidents,
            hint: "Driver not reachable",
            href: `${eventPath}/incidents`,
            linkLabel: "Incidents",
            needsAction: stats.escalatedIncidents > 0,
          },
        ]}
      />

      <Row gutter={[24, 24]} align="top">
        <Col xs={24} xl={16} className="space-y-6">
          <Panel title="Event summary" icon={<BulbOutlined />} tone="amber">
            <div className="flex items-start justify-between gap-4">
              <p className="text-text leading-relaxed text-base">{summary}</p>
              <Button icon={<ReloadOutlined />} onClick={onRefresh} loading={isRefreshing}>
                Refresh
              </Button>
            </div>
          </Panel>
          <Panel title="Live activity" action={{ label: "All incidents", href: `${eventPath}/incidents` }} bodyPadding={0}>
            <DayGroupedList
              items={liveFeed(data)}
              getDate={(item) => item.at}
              getKey={(item) => item.id}
              renderItem={(item) => <FeedRow item={item} />}
              emptyText="No cars have entered yet."
            />
          </Panel>
        </Col>

        <Col xs={24} xl={8} className="space-y-6">
          <PendingCard
            title="Open incidents"
            caption="Waiting to be resolved"
            action={{ label: "Review", href: `${eventPath}/incidents` }}
            segments={[
              { label: "escalated", value: stats.escalatedIncidents, tone: "red" },
              { label: "with the driver", value: openIncidents - stats.escalatedIncidents, tone: "amber" },
            ]}
          />
          <RingChart
            title="Parking"
            icon={<CarOutlined />}
            centerValue={`${occupancyRate}%`}
            segments={[
              { label: "Taken", value: stats.occupied, tone: "red" },
              { label: "Free", value: stats.available, tone: "green" },
            ]}
            emptyText="No parking spaces drawn."
          />
          <AttentionList items={attentionItems(data, eventPath)} allClearText="Everything is running smoothly." />
        </Col>
      </Row>
    </div>
  );
}
