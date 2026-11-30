"use client";

import { useCallback, useRef } from "react";
import { useParams } from "next/navigation";
import { Button, Card, Col, Descriptions, Form, Input, Result, Row, Tooltip } from "antd";
import { CameraOutlined, CheckCircleFilled, LogoutOutlined, SearchOutlined } from "@ant-design/icons";
import { EventPageHeader } from "@/components/events/event-page-header";
import { LiveGateScanner } from "@/components/events/live-gate-scanner";
import { StatusTag } from "@/components/ui/status-tag";
import { useScanPlate, useScanPlateFrame } from "@/hooks/use-event-vehicles";
import { useExitDesk, type ExitStep } from "@/hooks/use-exit-desk";
import { formatTime } from "@/lib/dates";
import { notify } from "@/lib/notify";
import type { PlateConsensus } from "@/lib/plate-consensus";

/** Security's screen: point the camera at a leaving car (or type its plate) and mark it out. Admitting stays at the gate. */
export default function ExitDeskPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const [form] = Form.useForm<{ plateNumber: string }>();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const desk = useExitDesk(eventId);
  const scanPlate = useScanPlate(eventId);
  const scanFrame = useScanPlateFrame(eventId);

  const handlePlateLocked = useCallback(
    (lock: PlateConsensus) => {
      if (lock.match) desk.showScan(lock.text, lock.match);
    },
    [desk],
  );

  const handlePlatePhoto = async (changeEvent: React.ChangeEvent<HTMLInputElement>) => {
    const photo = changeEvent.target.files?.[0];
    changeEvent.target.value = "";
    if (!photo) return;

    const scan = await scanPlate.mutateAsync(photo).catch(() => null);
    if (!scan) return;
    const plate = scan.ocr.plate ?? scan.ocr.text;
    if (!scan.ocr.success || !plate) {
      notify.error("Couldn't read a plate number from that photo. Try again or type it.");
      return;
    }
    form.setFieldsValue({ plateNumber: plate });
    desk.showScan(plate, scan);
  };

  const submitTypedPlate = ({ plateNumber }: { plateNumber: string }) => {
    desk.showPlate(plateNumber);
    form.resetFields();
  };

  return (
    <>
      <EventPageHeader
        eventId={eventId}
        title="Exit"
        subtitle={desk.isLoadingCars ? "Find a leaving car and mark it out." : `Find a leaving car and mark it out. ${desk.carsInside} parked now.`}
      />

      <Row gutter={[24, 24]} align="top">
        <Col xs={24} lg={12}>
          <Card title="Live camera" className="mb-6">
            <LiveGateScanner readFrame={scanFrame.mutateAsync} onLock={handlePlateLocked} />
          </Card>
          <Card title="Or enter the plate">
            <input ref={fileInputRef} type="file" accept="image/*" capture="environment" aria-label="Number plate photo" className="hidden" onChange={handlePlatePhoto} />
            <Form form={form} name="exit-plate" layout="vertical" onFinish={submitTypedPlate}>
              <Form.Item name="plateNumber" label="Number plate" rules={[{ required: true, whitespace: true, message: "Enter the number plate." }]}>
                <Input
                  size="large"
                  placeholder="e.g. LEA 4729"
                  className="!text-lg !font-semibold"
                  suffix={
                    <Tooltip title="Read plate from a photo">
                      <Button type="text" aria-label="Read plate from a photo" icon={<CameraOutlined />} loading={scanPlate.isPending} onClick={() => fileInputRef.current?.click()} />
                    </Tooltip>
                  }
                />
              </Form.Item>
              <Button type="primary" htmlType="submit" size="large" block icon={<SearchOutlined />}>
                Find car
              </Button>
            </Form>
          </Card>
        </Col>

        <Col xs={24} lg={12}>
          <Card title="Leaving car">
            <ExitCard step={desk.step} busy={desk.isExiting} onMarkExit={desk.markExit} onNext={desk.reset} />
          </Card>
        </Col>
      </Row>
    </>
  );
}

interface ExitCardProps {
  step: ExitStep;
  busy: boolean;
  onMarkExit: () => void;
  onNext: () => void;
}

function ExitCard({ step, busy, onMarkExit, onNext }: ExitCardProps) {
  switch (step.name) {
    case "idle":
      return <p className="py-10 text-center text-text-dim">Point the camera at the plate, or type it, to find the car.</p>;

    case "not-inside":
      return (
        <Result
          status="warning"
          title={`${step.plate} is not parked here`}
          subTitle="No car with this plate is inside the event right now. Check the plate, or call the organiser."
          extra={<Button onClick={onNext}>Next car</Button>}
        />
      );

    case "exited":
      return (
        <Result
          icon={<CheckCircleFilled className="!text-green-text" />}
          title={`${step.vehicle.plateNumber} has left`}
          subTitle="Its parking space is free again."
          extra={
            <Button type="primary" onClick={onNext}>
              Next car
            </Button>
          }
        />
      );

    case "inside":
      return (
        <div>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-3xl font-bold text-primary-text">{step.vehicle.plateNumber}</h2>
            <StatusTag status={step.vehicle.entryStatus} />
          </div>
          <Descriptions
            bordered
            size="small"
            column={1}
            className="mb-6"
            items={[
              { key: "space", label: "Parking space", children: step.vehicle.slot?.label ?? "N/A" },
              { key: "since", label: "Came in at", children: step.vehicle.entryTime ? formatTime(step.vehicle.entryTime) : "N/A" },
            ]}
          />
          <Button type="primary" size="large" block icon={<LogoutOutlined />} loading={busy} onClick={onMarkExit}>
            Mark exit and free the space
          </Button>
          <Button type="link" block className="!mt-2" onClick={onNext}>
            Not this car
          </Button>
        </div>
      );
  }
}
