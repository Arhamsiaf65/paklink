"use client";

import { useMemo, useState, type ReactNode } from "react";
import { Button, Card, DatePicker, Segmented, Tag, Tooltip } from "antd";
import {
  CalendarOutlined,
  CarOutlined,
  ClockCircleOutlined,
  CustomerServiceOutlined,
  DashboardOutlined,
  DownloadOutlined,
  FilePdfOutlined,
  ShoppingOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons";
import dayjs, { type Dayjs } from "dayjs";
import { PageHeader } from "@/components/shell";
import { useDownloadReport } from "@/hooks/use-admin-data";
import type { ReportType } from "@/services/admin.service";

interface ReportOption {
  type: ReportType;
  title: string;
  description: string;
  icon: ReactNode;
  /** The headline figures and tables in the PDF (be/src/modules/reports/report.service.ts). */
  contents: string[];
  /** Reports about a snapshot (like what is waiting to be dispatched) have no period to choose. */
  hasPeriod: boolean;
}

const REPORT_OPTIONS: ReportOption[] = [
  {
    type: "summary",
    title: "Platform summary",
    description: "The whole platform on one page: money in, growth and where every sticker stands.",
    icon: <DashboardOutlined />,
    contents: ["Revenue", "Orders", "New users", "Sticker status"],
    hasPeriod: true,
  },
  {
    type: "orders",
    title: "Orders and revenue",
    description: "Every sticker order with its amount, plan and payment, totalled by plan, method and status.",
    icon: <ShoppingOutlined />,
    contents: ["Revenue received", "Cash to collect", "By plan", "All orders"],
    hasPeriod: true,
  },
  {
    type: "fulfilment",
    title: "Sticker fulfilment",
    description: "What is waiting to be printed, dispatched or delivered, with couriers and tracking numbers.",
    icon: <CarOutlined />,
    contents: ["To print", "To dispatch", "On the way", "Tracking"],
    hasPeriod: false,
  },
  {
    type: "users",
    title: "Users",
    description: "Who joined, with their vehicles and orders, against the platform's totals.",
    icon: <TeamOutlined />,
    contents: ["New users", "Total users", "Vehicles", "With an order"],
    hasPeriod: true,
  },
  {
    type: "events",
    title: "Events",
    description: "Events with their organisers, fees received, cars admitted and incidents reported.",
    icon: <CalendarOutlined />,
    contents: ["Fees received", "Cars admitted", "Incidents"],
    hasPeriod: true,
  },
  {
    type: "support",
    title: "Support requests",
    description: "Every request from customers, who sent it and whether it has been resolved.",
    icon: <CustomerServiceOutlined />,
    contents: ["Open", "Resolved", "From signed-in users"],
    hasPeriod: true,
  },
];

const DAY_FORMAT = "YYYY-MM-DD";

type PeriodKey = "all" | "today" | "7d" | "30d" | "month" | "lastMonth" | "custom";
type DayRange = [Dayjs | null, Dayjs | null] | null;

const PERIOD_OPTIONS: { label: string; value: PeriodKey }[] = [
  { label: "All time", value: "all" },
  { label: "Today", value: "today" },
  { label: "7 days", value: "7d" },
  { label: "30 days", value: "30d" },
  { label: "This month", value: "month" },
  { label: "Last month", value: "lastMonth" },
  { label: "Custom", value: "custom" },
];

/** Pure: the calendar days a preset covers, or null for "all time". Custom ranges come from the date picker. */
function presetRange(period: Exclude<PeriodKey, "custom">, today: Dayjs): [Dayjs, Dayjs] | null {
  switch (period) {
    case "all":
      return null;
    case "today":
      return [today, today];
    case "7d":
      return [today.subtract(6, "day"), today];
    case "30d":
      return [today.subtract(29, "day"), today];
    case "month":
      return [today.startOf("month"), today];
    case "lastMonth": {
      const lastMonth = today.subtract(1, "month");
      return [lastMonth.startOf("month"), lastMonth.endOf("month")];
    }
  }
}

/** Pure: the period in words, e.g. "1 Nov – 30 Nov 2026", "from 3 Nov 2026" or "all time". */
function describeRange(range: DayRange): string {
  const [from, to] = range ?? [null, null];
  if (from && to) return from.isSame(to, "day") ? from.format("D MMM YYYY") : `${from.format(from.isSame(to, "year") ? "D MMM" : "D MMM YYYY")} – ${to.format("D MMM YYYY")}`;
  if (from) return `from ${from.format("D MMM YYYY")}`;
  if (to) return `up to ${to.format("D MMM YYYY")}`;
  return "all time";
}

interface ReportPeriod {
  from?: string;
  to?: string;
  label: string;
}

function usePeriodSelection() {
  const [period, setPeriod] = useState<PeriodKey>("all");
  const [customRange, setCustomRange] = useState<DayRange>(null);

  const selected = useMemo<ReportPeriod>(() => {
    const range: DayRange = period === "custom" ? customRange : presetRange(period, dayjs());
    return { from: range?.[0]?.format(DAY_FORMAT), to: range?.[1]?.format(DAY_FORMAT), label: describeRange(range) };
  }, [period, customRange]);

  return { period, setPeriod, customRange, setCustomRange, selected };
}

interface PeriodBarProps {
  period: PeriodKey;
  onPeriodChange: (period: PeriodKey) => void;
  customRange: DayRange;
  onCustomRangeChange: (range: DayRange) => void;
  label: string;
}

function PeriodBar({ period, onPeriodChange, customRange, onCustomRangeChange, label }: PeriodBarProps) {
  return (
    <Card className="mb-6" styles={{ body: { padding: 20 } }}>
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex items-center gap-3">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[12px] bg-primary-soft text-lg text-primary-text" aria-hidden="true">
            <ClockCircleOutlined />
          </span>
          <div className="leading-tight">
            <p className="m-0 text-sm font-semibold text-text">Report period</p>
            <p className="m-0 mt-0.5 text-sm text-text-dim" aria-live="polite">
              Covering <span className="font-semibold text-text">{label}</span>
            </p>
          </div>
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="max-w-full overflow-x-auto">
            <Segmented<PeriodKey> value={period} onChange={onPeriodChange} options={PERIOD_OPTIONS} aria-label="Report period" />
          </div>
          {period === "custom" && (
            <DatePicker.RangePicker
              value={customRange}
              onChange={onCustomRangeChange}
              allowEmpty={[true, true]}
              disabledDate={(day) => day.isAfter(dayjs(), "day")}
              placeholder={["Start date", "End date"]}
              aria-label="Custom report period"
              className="sm:w-64"
            />
          )}
        </div>
      </div>
    </Card>
  );
}

function ReportCard({ option, period }: { option: ReportOption; period: ReportPeriod }) {
  const download = useDownloadReport();
  const submit = () => download.mutate({ type: option.type, ...(option.hasPeriod ? { from: period.from, to: period.to } : {}) });

  return (
    <Card hoverable className="h-full" styles={{ body: { display: "flex", height: "100%", flexDirection: "column", gap: 16, padding: 24 } }}>
      <div className="flex items-start justify-between gap-3">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-primary-soft text-xl text-primary-text" aria-hidden="true">
          {option.icon}
        </span>
        {option.hasPeriod ? (
          <Tag icon={<CalendarOutlined />} className="!m-0 !rounded-full" bordered={false}>
            {period.label}
          </Tag>
        ) : (
          <Tooltip title="Shows the situation right now, so the period does not apply.">
            <Tag icon={<ThunderboltOutlined />} color="processing" className="!m-0 !rounded-full" bordered={false}>
              Live snapshot
            </Tag>
          </Tooltip>
        )}
      </div>
      <div className="min-w-0">
        <h2 className="m-0 text-lg font-semibold text-text">{option.title}</h2>
        <p className="mb-0 mt-1.5 text-sm leading-relaxed text-text-dim">{option.description}</p>
      </div>
      <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0" aria-label={`In the ${option.title} report`}>
        {option.contents.map((item) => (
          <li key={item} className="rounded-full border border-line px-2.5 py-0.5 text-xs text-text-dim">
            {item}
          </li>
        ))}
      </ul>
      <div className="mt-auto flex items-center justify-between gap-3 border-t border-line pt-4">
        <span className="flex items-center gap-1.5 text-xs text-text-faint">
          <FilePdfOutlined aria-hidden="true" /> PDF
        </span>
        <Button icon={<DownloadOutlined />} loading={download.isPending} onClick={submit} aria-label={`Download the ${option.title} report`}>
          Download
        </Button>
      </div>
    </Card>
  );
}

export default function ReportsPage() {
  const { period, setPeriod, customRange, setCustomRange, selected } = usePeriodSelection();

  return (
    <>
      <PageHeader
        homeHref="/"
        breadcrumb={[{ title: "Management" }, { title: "Reports" }]}
        title="Reports"
        subtitle="Choose a period once, then download a PDF of any part of the platform."
      />
      <PeriodBar period={period} onPeriodChange={setPeriod} customRange={customRange} onCustomRangeChange={setCustomRange} label={selected.label} />
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 xl:grid-cols-3">
        {REPORT_OPTIONS.map((option) => (
          <ReportCard key={option.type} option={option} period={selected} />
        ))}
      </div>
    </>
  );
}
