"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Button, Card, Col, Empty, Form, Input, Modal, Radio, Row, Tooltip, type TableProps } from "antd";
import { PlusOutlined, SettingOutlined } from "@ant-design/icons";
import { AppTable } from "@/components/ui/app-table";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { LinkButton } from "@/components/ui/link-button";
import { StatusTag } from "@/components/ui/status-tag";
import { useCreateEvent, useEvents } from "@/hooks/use-events";
import { formatRupees } from "@/lib/currency";
import { formatDateTime } from "@/lib/dates";
import { notify } from "@/lib/notify";
import { ParkingLayoutEditor } from "@/components/events/parking-layout-editor";
import { countSlots, eventPrice, layoutProblem, newAreaDraft } from "@/lib/parking-layout";
import type { EventDetails } from "@/services/event-dashboard.service";
import type { ParkingAreaDraft } from "@/types/parking";
import { tablePagination } from "@/lib/pagination";

interface EventFormValues {
  name: string;
  /** `datetime-local` values in the organiser's own time. */
  startsAt: string;
  endsAt: string;
  description?: string;
  areas: ParkingAreaDraft[];
  paymentMethod: EventDetails["paymentMethod"];
}

const COLUMNS: TableProps<EventDetails>["columns"] = [
  {
    title: "Event",
    dataIndex: "name",
    render: (name: string, event) => (
      <>
        <h3 className="text-[15px] font-semibold">
          <Link href={`/dashboard/events/${event.id}`} className="!text-primary-text hover:underline underline-offset-4">
            {name}
          </Link>
        </h3>
        {event.description && <p className="text-sm text-text-dim line-clamp-1 max-w-[320px]">{event.description}</p>}
      </>
    ),
  },
  {
    title: "When",
    key: "when",
    render: (_, event) => (
      <>
        <span className="block text-text">{formatDateTime(event.startsAt)}</span>
        <span className="block text-sm text-text-dim">to {formatDateTime(event.endsAt)}</span>
      </>
    ),
  },
  { title: "Capacity", dataIndex: "capacity", render: (capacity: number | null) => (capacity ? `${capacity} spaces` : "—") },
  {
    title: "Payment",
    key: "payment",
    render: (_, event) => (
      <>
        <span className="block text-text">
          {formatRupees(event.price)} · {event.paymentMethod}
        </span>
        <StatusTag status={event.paymentStatus} className="!m-0 !mt-1" />
      </>
    ),
  },
  { title: "Status", dataIndex: "status", render: (status: string) => <StatusTag status={status} /> },
  {
    title: "Actions",
    key: "actions",
    align: "right",
    render: (_, event) => (
      <Tooltip title="Manage event">
        <LinkButton href={`/dashboard/events/${event.id}`} icon={<SettingOutlined />} aria-label={`Manage ${event.name}`} />
      </Tooltip>
    ),
  },
];

/** The form lives inside the dialog, so its instance only exists while the form is on screen. */
function RegisterEventForm({ onClose }: { onClose: () => void }) {
  const [form] = Form.useForm<EventFormValues>();
  const createEvent = useCreateEvent();

  const startsAt = Form.useWatch("startsAt", form);
  const endsAt = Form.useWatch("endsAt", form);
  const areas = Form.useWatch("areas", form) ?? [];
  const spaces = countSlots(areas);
  const price = startsAt && endsAt && new Date(endsAt) > new Date(startsAt) ? eventPrice(new Date(startsAt), new Date(endsAt), spaces) : null;

  const submit = async (values: EventFormValues) => {
    await createEvent.mutateAsync({
      name: values.name.trim(),
      startsAt: new Date(values.startsAt).toISOString(),
      endsAt: new Date(values.endsAt).toISOString(),
      description: values.description?.trim() || undefined,
      areas: values.areas.map(({ name, rowSlotCounts, posX, posY }) => ({ name: name.trim(), rowSlotCounts, posX, posY })),
      paymentMethod: values.paymentMethod,
    });
    form.resetFields();
    onClose();
  };

  return (
    <>
      <Form
        form={form}
        id="register-event"
        name="register-event"
        layout="vertical"
        requiredMark={false}
        initialValues={{ paymentMethod: "STRIPE", areas: [{ ...newAreaDraft([]), name: "Main lot", rowSlotCounts: [10, 10, 10] }] }}
        onFinish={submit}
        className="!mt-4"
      >
        <Form.Item name="name" label="Event Name" rules={[{ required: true, whitespace: true, message: "Name the event." }]}>
          <Input placeholder="e.g. Annual Tech Conference" maxLength={100} />
        </Form.Item>
        <Row gutter={16}>
          <Col xs={24} sm={12}>
            <Form.Item name="startsAt" label="Start Date/Time" rules={[{ required: true, message: "Choose when it starts." }]}>
              <Input type="datetime-local" />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="endsAt"
              label="End Date/Time"
              dependencies={["startsAt"]}
              rules={[
                { required: true, message: "Choose when it ends." },
                ({ getFieldValue }) => ({
                  validator: (_, value?: string) =>
                    !value || !getFieldValue("startsAt") || new Date(value) > new Date(getFieldValue("startsAt"))
                      ? Promise.resolve()
                      : Promise.reject(new Error("The end must be after the start.")),
                }),
              ]}
            >
              <Input type="datetime-local" />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="description" label="Description (Optional)">
          <Input.TextArea rows={2} placeholder="Brief details about the event" maxLength={500} />
        </Form.Item>
        <Form.Item
          name="areas"
          label="Parking layout"
          extra="Draw the parking the way the space really is. Every space becomes a numbered slot that cars are given at the gate."
          rules={[{ validator: (_, value?: ParkingAreaDraft[]) => { const problem = layoutProblem(value ?? []); return problem ? Promise.reject(new Error(problem)) : Promise.resolve(); } }]}
        >
          <ParkingLayoutEditor />
        </Form.Item>
        <Form.Item name="paymentMethod" label="Payment Method" extra={price === null ? "Choose the dates to see the price." : `${spaces} spaces · ${formatRupees(price)} in total`} className="!mb-0">
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            options={[
              { value: "STRIPE", label: "Card (Stripe)" },
              { value: "COD", label: "Cash" },
            ]}
          />
        </Form.Item>
      </Form>
      <div className="mt-6 flex justify-end gap-2">
        <Button onClick={onClose}>Cancel</Button>
        <Button type="primary" htmlType="submit" form="register-event" loading={createEvent.isPending}>
          Register Event
        </Button>
      </div>
    </>
  );
}

function RegisterEventModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal title="Register event" open={open} onCancel={onClose} destroyOnHidden width={960} footer={null}>
      <RegisterEventForm onClose={onClose} />
    </Modal>
  );
}

function EventsPageContent() {
  const searchParams = useSearchParams();
  const { data: events = [], isLoading, isError, refetch } = useEvents();
  const [isRegisterOpen, setIsRegisterOpen] = useState(searchParams.get("action") === "create");

  useEffect(() => {
    if (searchParams.get("checkout") === "cancelled") {
      notify.info('Payment cancelled. Your event is saved; open it and choose "Pay now" when you\'re ready.');
    }
  }, [searchParams]);

  const registerButton = (
    <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setIsRegisterOpen(true)}>
      Register Event
    </Button>
  );

  return (
    <>
      <PageHeader
        breadcrumb={[{ title: "Events" }, { title: "My events" }]}
        title="My events"
        subtitle="Register and manage parking for your events."
        actions={registerButton}
      />

      <Card styles={{ body: { padding: 0 } }}>
        <AppTable
          rowKey="id"
          columns={COLUMNS}
          dataSource={events}
          loading={isLoading}
          pagination={tablePagination("events")}
          scroll={{ x: 960 }}
          locale={{
            emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : (
              <Empty
                image={Empty.PRESENTED_IMAGE_SIMPLE}
                description="No events yet. Register one to give your guests QR parking passes."
              />
            ),
          }}
        />
      </Card>

      <RegisterEventModal open={isRegisterOpen} onClose={() => setIsRegisterOpen(false)} />
    </>
  );
}

export default function EventsPage() {
  return (
    <Suspense fallback={null}>
      <EventsPageContent />
    </Suspense>
  );
}
