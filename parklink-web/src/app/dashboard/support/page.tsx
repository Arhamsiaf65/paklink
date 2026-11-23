"use client";

import { Button, Card, Col, Empty, Form, Input, Row, Skeleton } from "antd";
import { SendOutlined } from "@ant-design/icons";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { StatusTag } from "@/components/ui/status-tag";
import { useCreateSupportRequest, useSupportRequests } from "@/hooks/use-support";
import { formatDateTime } from "@/lib/dates";
import type { SupportRequest } from "@/services/support.service";

interface RequestFormValues {
  subject: string;
  message: string;
  email: string;
}

function RequestCard({ request }: { request: SupportRequest }) {
  return (
    <li className="rounded-lg border border-line p-4">
      <div className="flex items-start justify-between gap-3">
        <h3 className="m-0 min-w-0 text-base font-semibold text-text">{request.subject}</h3>
        <StatusTag status={request.status} label={request.status === "OPEN" ? "Waiting for a reply" : "Resolved"} />
      </div>
      <p className="mb-0 mt-1 text-xs text-text-faint">{formatDateTime(request.createdAt)}</p>
      <p className="mb-0 mt-2 whitespace-pre-line text-text-dim">{request.message}</p>
      {request.reply && (
        <div className="mt-3 rounded-md bg-primary-soft p-3">
          <p className="m-0 text-xs font-semibold uppercase tracking-wide text-primary-text">PakLink Support</p>
          <p className="mb-0 mt-1 whitespace-pre-line text-text">{request.reply}</p>
        </div>
      )}
    </li>
  );
}

export default function SupportPage() {
  const [form] = Form.useForm<RequestFormValues>();
  const { data: requests = [], isLoading, isError, refetch } = useSupportRequests();
  const send = useCreateSupportRequest(() => form.resetFields());

  return (
    <>
      <PageHeader breadcrumb={[{ title: "Account" }, { title: "Support" }]} title="Help & support" subtitle="Tell us about a problem with an order, a sticker or your account. We reply here and by text message." />

      <Row gutter={[24, 24]} align="top">
        <Col xs={24} lg={11}>
          <Card title="Send a request">
            <Form<RequestFormValues> form={form} layout="vertical" size="large" initialValues={{ email: "" }} onFinish={(values) => send.mutate({ ...values, email: values.email.trim() })}>
              <Form.Item name="subject" label="What is it about?" rules={[{ required: true, whitespace: true, message: "Give your request a short title." }, { min: 3, message: "A few more words, please." }]}>
                <Input placeholder="e.g. My stickers have not arrived" maxLength={120} />
              </Form.Item>
              <Form.Item name="message" label="Tell us more" rules={[{ required: true, whitespace: true, message: "Describe the problem." }, { min: 10, message: "Please write at least a sentence." }]}>
                <Input.TextArea rows={5} maxLength={2000} showCount placeholder="What happened, and what did you expect?" />
              </Form.Item>
              <Form.Item name="email" label="Email (optional)" extra="We will also text the number on your account." rules={[{ type: "email", message: "Enter a valid email address." }]}>
                <Input placeholder="you@example.com" inputMode="email" maxLength={200} />
              </Form.Item>
              <Button type="primary" htmlType="submit" block icon={<SendOutlined />} loading={send.isPending}>
                Send request
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={13}>
          <Card title="Your requests">
            {isLoading ? (
              <Skeleton active paragraph={{ rows: 4 }} />
            ) : isError ? (
              <LoadFailed onRetry={() => refetch()} what="your requests" />
            ) : requests.length === 0 ? (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="You have not sent any requests yet." />
            ) : (
              <ul className="m-0 list-none space-y-3 p-0">
                {requests.map((request) => (
                  <RequestCard key={request.id} request={request} />
                ))}
              </ul>
            )}
          </Card>
        </Col>
      </Row>
    </>
  );
}
