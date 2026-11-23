"use client";

import { useState, type ReactNode } from "react";
import { Button, Card, Col, DatePicker, Row } from "antd";
import { BankOutlined, CalendarOutlined, CarOutlined, CustomerServiceOutlined, DashboardOutlined, DownloadOutlined, ShoppingOutlined, TeamOutlined } from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { useDownloadReport } from "@/hooks/use-admin-data";
import type { ReportType } from "@/services/admin.service";

interface ReportOption {
  type: ReportType;
  title: string;
  description: string;
  icon: ReactNode;
  /** Reports about a snapshot (like what is waiting to be dispatched) have no period to choose. */
  hasPeriod: boolean;
}

const REPORT_OPTIONS: ReportOption[] = [
  { type: "summary", title: "Platform summary", description: "Revenue, orders, new users, events, support and where every sticker stands.", icon: <DashboardOutlined />, hasPeriod: true },
  { type: "orders", title: "Orders and revenue", description: "Every sticker order with its amount, plan and payment, plus totals by plan, method and status.", icon: <ShoppingOutlined />, hasPeriod: true },
  { type: "fulfilment", title: "Sticker fulfilment", description: "What is waiting to be printed, dispatched or delivered, with couriers and tracking numbers.", icon: <CarOutlined />, hasPeriod: false },
  { type: "users", title: "Users", description: "Who joined, with their vehicles and orders, and platform totals.", icon: <TeamOutlined />, hasPeriod: true },
  { type: "events", title: "Events", description: "Events, organisers, fees received, cars admitted and incidents reported.", icon: <CalendarOutlined />, hasPeriod: true },
  { type: "support", title: "Support requests", description: "Every request from customers, who sent it and whether it is resolved.", icon: <CustomerServiceOutlined />, hasPeriod: true },
];

const DAY_FORMAT = "YYYY-MM-DD";

const PRESETS: { label: string; value: [Dayjs, Dayjs] }[] = [
  { label: "Today", value: [dayjs(), dayjs()] },
  { label: "Last 7 days", value: [dayjs().subtract(6, "day"), dayjs()] },
  { label: "Last 30 days", value: [dayjs().subtract(29, "day"), dayjs()] },
  { label: "This month", value: [dayjs().startOf("month"), dayjs()] },
  { label: "Last month", value: [dayjs().subtract(1, "month").startOf("month"), dayjs().subtract(1, "month").endOf("month")] },
];

function ReportCard({ option }: { option: ReportOption }) {
  const [range, setRange] = useState<[Dayjs | null, Dayjs | null] | null>(null);
  const download = useDownloadReport();

  const submit = () =>
    download.mutate({
      type: option.type,
      from: range?.[0]?.format(DAY_FORMAT),
      to: range?.[1]?.format(DAY_FORMAT),
    });

  return (
    <Card className="h-full" styles={{ body: { display: "flex", height: "100%", flexDirection: "column", gap: 16 } }}>
      <div className="flex items-start gap-3">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[14px] bg-primary-soft text-xl text-primary-text" aria-hidden="true">
          {option.icon}
        </span>
        <div className="min-w-0">
          <h2 className="m-0 text-lg font-semibold text-text">{option.title}</h2>
          <p className="mb-0 mt-1 text-text-dim">{option.description}</p>
        </div>
      </div>
      <div className="mt-auto flex flex-col gap-3">
        {option.hasPeriod ? (
          <DatePicker.RangePicker value={range} onChange={setRange} presets={PRESETS} allowEmpty={[true, true]} className="w-full" placeholder={["From (optional)", "To (optional)"]} aria-label={`Period for ${option.title}`} />
        ) : (
          <p className="m-0 text-sm text-text-faint">A snapshot of right now, so there is no period to choose.</p>
        )}
        <Button type="primary" icon={<DownloadOutlined />} loading={download.isPending} onClick={submit} block>
          Download PDF
        </Button>
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  return (
    <AdminLayout>
      <PageHeader
        homeHref="/"
        breadcrumb={[{ title: "Management" }, { title: "Reports" }]}
        title="Reports"
        subtitle="Download a PDF of any part of the platform. Leave the dates empty to include everything."
      />
      <Row gutter={[20, 20]}>
        {REPORT_OPTIONS.map((option) => (
          <Col key={option.type} xs={24} md={12} xl={8}>
            <ReportCard option={option} />
          </Col>
        ))}
      </Row>
    </AdminLayout>
  );
}
