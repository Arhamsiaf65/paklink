"use client";

import { useCallback } from "react";
import { useRouter } from "next/navigation";
import { Button, Card, Divider, Form, Input } from "antd";
import { CarOutlined, SearchOutlined } from "@ant-design/icons";
import { MobileFlowLayout } from "@/components/layout/mobile-flow-layout";
import { QrScannerPanel } from "@/components/scan/qr-scanner-panel";

/** Scan a PakLink sticker with the camera, or type its code or the number plate. */
export default function ScanSearchPage() {
  const router = useRouter();
  const goTo = useCallback((path: string) => router.push(path), [router]);

  return (
    <MobileFlowLayout caption="Contact the owner anonymously">
      <Card>
        <h1 className="text-xl font-semibold text-text">Scan a PakLink sticker</h1>
        <p className="mt-1 mb-5 text-text-dim">Reach the owner about their car without ever seeing their number.</p>

        <QrScannerPanel onTarget={goTo} />

        <Divider plain className="!my-6 !text-sm !text-text-faint">
          Can&apos;t scan? Type it instead
        </Divider>

        <Form
          name="scan-search"
          layout="vertical"
          onFinish={({ identifier }: { identifier: string }) => goTo(`/scan/${encodeURIComponent(identifier.trim())}`)}
        >
          <Form.Item
            name="identifier"
            label="Number plate or sticker code"
            normalize={(value: string) => value.toUpperCase()}
            rules={[{ required: true, whitespace: true, message: "Please enter a vehicle plate or sticker code." }]}
          >
            <Input size="large" prefix={<CarOutlined className="text-text-faint" />} placeholder="e.g. MN-987 or PLK-7KQ2-M9XD" />
          </Form.Item>
          <Button htmlType="submit" size="large" block icon={<SearchOutlined />}>
            Find vehicle
          </Button>
        </Form>
      </Card>
    </MobileFlowLayout>
  );
}
