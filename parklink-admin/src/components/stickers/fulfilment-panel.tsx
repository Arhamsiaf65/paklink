"use client";

import { useState } from "react";
import { AutoComplete, Button, Card, Form, Input, Modal, Steps } from "antd";
import { CarOutlined, CheckCircleOutlined, InboxOutlined } from "@ant-design/icons";
import { useDispatchOrder, useMarkOrderDelivered, useMarkOrderPrinted } from "@/hooks/use-admin-data";
import type { OrderPrintout } from "@/services/admin.service";

const COURIER_SUGGESTIONS = ["TCS", "Leopards Courier", "M&P", "PostEx", "Pakistan Post"].map((value) => ({ value }));
const STEP_OF = { NEW: 0, PRINTED: 1, DISPATCHED: 2, DELIVERED: 3 } as const;

interface DispatchFormValues {
  courier: string;
  trackingNumber: string;
}

/** Printed, dispatched, delivered: the admin moves the order along here, and the customer sees it on their order. */
export function FulfilmentPanel({ order }: Pick<OrderPrintout, "order">) {
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [form] = Form.useForm<DispatchFormValues>();
  const markPrinted = useMarkOrderPrinted();
  const dispatch = useDispatchOrder();
  const markDelivered = useMarkOrderDelivered();

  const submitDispatch = async (values: DispatchFormValues) => {
    await dispatch.mutateAsync({ orderId: order.id, courier: values.courier.trim(), trackingNumber: values.trackingNumber.trim() });
    setDispatchOpen(false);
    form.resetFields();
  };

  return (
    <Card className="print-hidden !mb-4">
      <Steps
        size="small"
        responsive={false}
        current={STEP_OF[order.fulfilment]}
        items={[{ title: "To print" }, { title: "Printed" }, { title: "Dispatched" }, { title: "Delivered" }]}
      />
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {order.fulfilment === "NEW" && (
          <Button type="primary" icon={<InboxOutlined />} loading={markPrinted.isPending} onClick={() => markPrinted.mutate(order.id)}>
            Mark as printed
          </Button>
        )}
        {order.fulfilment === "PRINTED" && (
          <Button type="primary" icon={<CarOutlined />} onClick={() => setDispatchOpen(true)}>
            Dispatch…
          </Button>
        )}
        {order.fulfilment === "DISPATCHED" && (
          <>
            <span className="text-text-dim">
              {order.courier} · Tracking {order.trackingNumber}
            </span>
            <Button type="primary" icon={<CheckCircleOutlined />} loading={markDelivered.isPending} onClick={() => markDelivered.mutate(order.id)}>
              Mark delivered
            </Button>
          </>
        )}
        {order.fulfilment === "DELIVERED" && <span className="text-text-dim">Delivered. Nothing left to do for this order.</span>}
        {order.fulfilment === "NEW" && <span className="text-sm text-text-dim">Print the sheet below, then mark it as printed.</span>}
      </div>

      <Modal title="Dispatch order" open={dispatchOpen} onCancel={() => setDispatchOpen(false)} okText="Dispatch" onOk={() => form.submit()} confirmLoading={dispatch.isPending} destroyOnHidden>
        <p className="text-text-dim">The customer is texted these details and sees them on their order.</p>
        <Form<DispatchFormValues> form={form} layout="vertical" onFinish={submitDispatch}>
          <Form.Item name="courier" label="Courier" rules={[{ required: true, whitespace: true, message: "Enter the courier." }]}>
            <AutoComplete options={COURIER_SUGGESTIONS} placeholder="e.g. TCS" />
          </Form.Item>
          <Form.Item name="trackingNumber" label="Tracking number" rules={[{ required: true, whitespace: true, message: "Enter the tracking number." }]}>
            <Input placeholder="Consignment / tracking number" maxLength={60} />
          </Form.Item>
        </Form>
      </Modal>
    </Card>
  );
}
