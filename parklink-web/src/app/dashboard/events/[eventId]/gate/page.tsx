"use client";

import { useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { Button, Card, Col, Form, Input, Row, Tooltip } from "antd";
import { CameraOutlined, RightOutlined } from "@ant-design/icons";
import { EventPageHeader } from "@/components/events/event-page-header";
import { GateEntryCard } from "@/components/events/gate-entry-card";
import { LiveGateScanner } from "@/components/events/live-gate-scanner";
import { RecentEntries } from "@/components/events/recent-entries";
import { useScanPlate, useScanPlateFrame } from "@/hooks/use-event-vehicles";
import { useGateDesk } from "@/hooks/use-gate-desk";
import type { PlateConsensus } from "@/lib/plate-consensus";
import { notify } from "@/lib/notify";
import type { PlateScanResult } from "@/services/event-vehicle.service";

export default function GateOperationsPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [form] = Form.useForm<{ plateNumber: string }>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const desk = useGateDesk(eventId);
  const scanPlate = useScanPlate(eventId);
  const scanFrame = useScanPlateFrame(eventId);

  /** A car the event already knows about goes straight to its own screen; any other plate starts an entry. */
  const handleRead = useCallback(
    (plateNumber: string, scan: Pick<PlateScanResult, "state" | "vehicle">) => {
      if (scan.state === "parked" && scan.vehicle) desk.showInside(scan.vehicle);
      else void desk.startWithPlate(plateNumber);
    },
    [desk],
  );

  const handlePlateLocked = useCallback(
    (lock: PlateConsensus) => {
      if (lock.match) handleRead(lock.text, lock.match);
    },
    [handleRead],
  );

  const handlePlatePhoto = async (changeEvent: React.ChangeEvent<HTMLInputElement>) => {
    const photo = changeEvent.target.files?.[0];
    changeEvent.target.value = "";
    if (!photo) return;

    const scan = await scanPlate.mutateAsync(photo).catch(() => null);
    if (!scan) return;
    const plate = scan.ocr.plate ?? scan.ocr.text;
    if (!scan.ocr.success || !plate) {
      notify.error("Couldn't read a plate number from that photo. Try again or type it manually.");
      return;
    }
    form.setFieldsValue({ plateNumber: plate });
    handleRead(plate, scan);
  };

  const submitTypedPlate = ({ plateNumber }: { plateNumber: string }) => {
    void desk.startWithPlate(plateNumber.trim());
    form.resetFields();
  };

  return (
    <>
      <EventPageHeader eventId={eventId} title="Gate operations" subtitle="Admit cars, give each a parking space, and mark them out when they leave." />

      <Row gutter={[24, 24]} align="top">
        <Col xs={24} lg={12}>
          <Card title="Live camera" className="mb-6">
            <LiveGateScanner readFrame={scanFrame.mutateAsync} onLock={handlePlateLocked} />
          </Card>
          <Card title="Or enter the plate">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              capture="environment"
              aria-label="Number plate photo"
              className="hidden"
              onChange={handlePlatePhoto}
            />
            <Form form={form} name="gate-plate" layout="vertical" onFinish={submitTypedPlate}>
              <Form.Item
                name="plateNumber"
                label="Number plate"
                rules={[{ required: true, whitespace: true, message: "Enter the number plate." }]}
                extra="Or use the camera button to read a photo of the plate."
              >
                <Input
                  size="large"
                  placeholder="e.g. LEA 4729"
                  className="!text-lg !font-semibold"
                  suffix={
                    <Tooltip title="Read plate from a photo">
                      <Button
                        type="text"
                        aria-label="Read plate from a photo"
                        icon={<CameraOutlined />}
                        loading={scanPlate.isPending}
                        onClick={() => fileInputRef.current?.click()}
                      />
                    </Tooltip>
                  }
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block icon={<RightOutlined />} disabled={desk.step.name !== "idle"}>
                Continue
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Car at the gate">
            <GateEntryCard
              step={desk.step}
              busy={desk.isBusy}
              onSendCode={desk.sendCode}
              onSubmitCode={desk.submitCode}
              onAdmitRecognised={desk.admitRecognised}
              onAdmitWithoutCode={desk.admitWithoutCode}
              onMarkExit={desk.markExit}
              onCancel={desk.reset}
            />
          </Card>
          <Card title="Recent entries" className="!mt-6">
            <RecentEntries eventId={eventId} />
          </Card>
        </Col>
      </Row>
    </>
  );
}
