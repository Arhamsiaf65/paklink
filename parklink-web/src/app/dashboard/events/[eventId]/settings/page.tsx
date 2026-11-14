"use client";

import { useEffect, useRef } from "react";
import { useParams } from "next/navigation";
import { QRCodeSVG } from "qrcode.react";
import { Button, Card, Form, Input, Skeleton, Tabs, Typography } from "antd";
import { DownloadOutlined, EditOutlined, QrcodeOutlined } from "@ant-design/icons";
import { EventPageHeader } from "@/components/events/event-page-header";
import { useEventDashboard } from "@/hooks/use-event-dashboard";
import { useUpdateEvent } from "@/hooks/use-events";
import { appUrl } from "@/lib/app-url";

interface EventSettingsFormValues {
  name: string;
  description?: string;
}

// Quiet zone around the code so printed copies scan reliably.
const QR_PADDING_PX = 20;

/** Renders the on-screen QR code to a white-backed PNG and downloads it. */
function downloadQrPng(svg: SVGSVGElement, fileName: string) {
  const image = new Image();
  image.onload = () => {
    const canvas = document.createElement("canvas");
    canvas.width = image.width + QR_PADDING_PX * 2;
    canvas.height = image.height + QR_PADDING_PX * 2;
    const context = canvas.getContext("2d");
    if (!context) return;
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, QR_PADDING_PX, QR_PADDING_PX);
    const link = document.createElement("a");
    link.download = fileName;
    link.href = canvas.toDataURL("image/png");
    link.click();
  };
  image.src = `data:image/svg+xml;base64,${btoa(new XMLSerializer().serializeToString(svg))}`;
}

export default function EventSettingsPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const { data, isLoading } = useEventDashboard(eventId);
  const updateEvent = useUpdateEvent(eventId);
  const [form] = Form.useForm<EventSettingsFormValues>();
  const qrRef = useRef<SVGSVGElement>(null);
  const event = data?.event;

  useEffect(() => {
    if (event) form.setFieldsValue({ name: event.name, description: event.description ?? undefined });
  }, [event, form]);

  const publicUrl = event ? appUrl(`/event/${event.publicToken}`) : "";

  return (
    <>
      <EventPageHeader eventId={eventId} title="Event settings" subtitle="Share the event QR code and edit the event's details." />

      <Card>
        {isLoading || !event ? (
          <Skeleton active paragraph={{ rows: 6 }} />
        ) : (
          <Tabs
            defaultActiveKey="qr"
            items={[
              {
                key: "qr",
                icon: <QrcodeOutlined />,
                label: "QR code",
                children: (
                  <div className="flex flex-col md:flex-row items-center gap-10 py-4">
                    <div className="rounded-lg border border-line bg-white p-5">
                      <QRCodeSVG value={publicUrl} size={220} bgColor="#ffffff" fgColor="#000000" level="H" ref={qrRef} />
                    </div>
                    <div className="max-w-md space-y-4">
                      <h2 className="text-lg font-semibold text-text">Public event portal</h2>
                      <p className="text-text-dim">
                        Print this QR code and place it at the entrance. Drivers scan it to register for parking or report a problem
                        such as a blocked car.
                      </p>
                      <Typography.Paragraph copyable={{ text: publicUrl }} className="!mb-0 rounded-md border border-line bg-paper px-3 py-2 font-mono text-sm">
                        {publicUrl}
                      </Typography.Paragraph>
                      <Button
                        type="primary"
                        icon={<DownloadOutlined />}
                        onClick={() => qrRef.current && downloadQrPng(qrRef.current, `event-${event.name.replace(/\s+/g, "-").toLowerCase()}-qr.png`)}
                      >
                        Download QR code
                      </Button>
                    </div>
                  </div>
                ),
              },
              {
                key: "general",
                icon: <EditOutlined />,
                label: "General details",
                children: (
                  <Form
                    form={form}
                    name="event-settings"
                    layout="vertical"
                    className="max-w-lg py-4"
                    onFinish={(values) => updateEvent.mutate({ name: values.name.trim(), description: values.description?.trim() || null })}
                  >
                    <Form.Item name="name" label="Event name" rules={[{ required: true, whitespace: true, message: "Name the event." }]}>
                      <Input maxLength={100} />
                    </Form.Item>
                    <Form.Item name="description" label="Description">
                      <Input.TextArea rows={4} maxLength={500} />
                    </Form.Item>
                    <Button type="primary" htmlType="submit" loading={updateEvent.isPending}>
                      Save changes
                    </Button>
                  </Form>
                ),
              },
            ]}
          />
        )}
      </Card>
    </>
  );
}
