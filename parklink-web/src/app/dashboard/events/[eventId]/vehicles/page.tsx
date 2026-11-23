"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Button, Card, Empty, Form, Input, Modal, Tabs, type TableProps } from "antd";
import { PlusOutlined } from "@ant-design/icons";
import { EventPageHeader } from "@/components/events/event-page-header";
import { AppTable } from "@/components/ui/app-table";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { useEventVehicles, useRegisterEventVehicle } from "@/hooks/use-event-vehicles";
import { formatDateTime } from "@/lib/dates";
import type { EventVehicle } from "@/types/event-vehicle";
import type { NewEventVehicle } from "@/services/event-vehicle.service";
import { pakistaniMobileRule, PHONE_PLACEHOLDER } from "@/lib/phone";
import { tablePagination } from "@/lib/pagination";

type EntryFilter = "ALL" | EventVehicle["entryStatus"];

const SOURCE_LABELS: Record<EventVehicle["source"], string> = {
  WALK_IN: "Walk-in",
  VIP_PRE_REGISTERED: "VIP",
  SELF_REGISTERED: "Registered by driver",
};

const COLUMNS: TableProps<EventVehicle>["columns"] = [
  { title: "Plate number", dataIndex: "plateNumber", render: (plate: string) => <span className="font-semibold text-primary-text">{plate}</span> },
  { title: "Space", dataIndex: "slot", render: (slot: EventVehicle["slot"]) => slot?.label ?? <span className="text-text-faint">—</span> },
  { title: "Driver contact", dataIndex: "eventPhone", render: (phone: string | null) => (phone ? <span className="font-mono">{phone}</span> : "—") },
  { title: "Type", dataIndex: "source", render: (source: EventVehicle["source"]) => SOURCE_LABELS[source] },
  { title: "Status", dataIndex: "entryStatus", render: (status: string) => <StatusTag status={status} /> },
  { title: "Entered", dataIndex: "entryTime", render: (time: string | null) => (time ? formatDateTime(time) : "—") },
  { title: "Left", dataIndex: "exitTime", render: (time: string | null) => (time ? formatDateTime(time) : "—") },
];

function RegisterVehicleModal({ eventId, open, onClose }: { eventId: string; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<NewEventVehicle>();
  const register = useRegisterEventVehicle(eventId);

  const submit = async (values: NewEventVehicle) => {
    await register.mutateAsync({
      plateNumber: values.plateNumber.trim(),
      vehicleCode: values.vehicleCode?.trim() || undefined,
      eventPhone: values.eventPhone?.trim() || undefined,
    });
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title="Pre-register a VIP"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" htmlType="submit" form="register-event-vehicle" loading={register.isPending}>
          Register
        </Button>,
      ]}
    >
      <Form form={form} id="register-event-vehicle" name="register-event-vehicle" layout="vertical" onFinish={submit} className="!mt-4">
        <Form.Item name="plateNumber" label="Plate number" rules={[{ required: true, whitespace: true, message: "Enter the number plate." }]}>
          <Input placeholder="e.g. LEA 4729" maxLength={20} />
        </Form.Item>
        <Form.Item name="vehicleCode" label="Pass code (optional)">
          <Input placeholder="e.g. VIP-01" maxLength={30} />
        </Form.Item>
        <Form.Item
          name="eventPhone"
          label="Driver contact number"
          extra="With a number, the VIP is admitted with one tap, no code needed."
          // Same rule as sign-up, staff accounts and the backend.
          rules={[pakistaniMobileRule]}
          className="!mb-0"
        >
          <Input placeholder={PHONE_PLACEHOLDER} maxLength={16} inputMode="tel" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function EventVehiclesPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const { data: vehicles = [], isLoading, isError, refetch } = useEventVehicles(eventId);
  const [filter, setFilter] = useState<EntryFilter>("ALL");
  const [isRegisterOpen, setIsRegisterOpen] = useState(false);

  const counts = useMemo(
    () => ({
      EXPECTED: vehicles.filter((vehicle) => vehicle.entryStatus === "EXPECTED").length,
      ENTERED: vehicles.filter((vehicle) => vehicle.entryStatus === "ENTERED").length,
      EXITED: vehicles.filter((vehicle) => vehicle.entryStatus === "EXITED").length,
    }),
    [vehicles],
  );
  const visible = filter === "ALL" ? vehicles : vehicles.filter((vehicle) => vehicle.entryStatus === filter);

  return (
    <>
      <EventPageHeader
        eventId={eventId}
        title="Vehicles"
        subtitle="Every car that has entered, and cars registered ahead (VIPs, or drivers who scanned the event QR code). Other cars are admitted at the gate."
        actions={
          <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setIsRegisterOpen(true)}>
            Pre-register a VIP
          </Button>
        }
      />

      <Tabs
        activeKey={filter}
        onChange={(key) => setFilter(key as EntryFilter)}
        items={[
          { key: "ALL", label: `All (${vehicles.length})` },
          { key: "ENTERED", label: `Inside (${counts.ENTERED})` },
          { key: "EXITED", label: `Left (${counts.EXITED})` },
          { key: "EXPECTED", label: `Expected (${counts.EXPECTED})` },
        ]}
      />

      <Card styles={{ body: { padding: 0 } }}>
        <AppTable
          rowKey="id"
          columns={COLUMNS}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("vehicles")}
          scroll={{ x: 980 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No cars yet" /> }}
        />
      </Card>

      <RegisterVehicleModal eventId={eventId} open={isRegisterOpen} onClose={() => setIsRegisterOpen(false)} />
    </>
  );
}
