"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Alert, Button, Card, Descriptions, Empty, Modal, Progress, Skeleton } from "antd";
import { EditOutlined, LogoutOutlined } from "@ant-design/icons";
import { EventPageHeader } from "@/components/events/event-page-header";
import { ParkingAreaBlock, type BlockSlot } from "@/components/events/parking-area-block";
import { ParkingLayoutEditor } from "@/components/events/parking-layout-editor";
import { LoadFailed } from "@/components/ui/load-failed";
import { useEventDashboard } from "@/hooks/use-event-dashboard";
import { useExitGate, useParking, useSaveParkingLayout } from "@/hooks/use-event-vehicles";
import { formatDateTime } from "@/lib/dates";
import { formatRupees } from "@/lib/currency";
import { canvasSize, countSlots, eventPrice, layoutProblem } from "@/lib/parking-layout";
import type { ParkingAreaDraft, ParkingAreaView, ParkingSlotView } from "@/types/parking";

/** The area's spaces as rows, top row first, using the layout the organiser drew. */
const rowsOf = (area: ParkingAreaView): BlockSlot[][] =>
  area.rowSlotCounts.map((_, rowIndex) =>
    area.slots
      .filter((slot) => slot.row === rowIndex + 1)
      .sort((a, b) => a.column - b.column)
      .map((slot) => ({ key: slot.id, label: slot.label, occupied: slot.occupant !== null })),
  );

/** The saved areas as editable drafts; `savedRowSlotCounts` is what after-payment edits may not exceed. */
const draftsOf = (areas: ParkingAreaView[]): ParkingAreaDraft[] =>
  areas.map(({ id, name, rowSlotCounts, posX, posY }) => ({ key: id, id, name, rowSlotCounts, posX, posY, savedRowSlotCounts: rowSlotCounts }));

interface EditLayoutModalProps {
  eventId: string;
  areas: ParkingAreaView[];
  locked: boolean;
  open: boolean;
  onClose: () => void;
}

function EditLayoutModal({ eventId, areas, locked, open, onClose }: EditLayoutModalProps) {
  const { data } = useEventDashboard(eventId);
  const save = useSaveParkingLayout(eventId);
  const [draft, setDraft] = useState<ParkingAreaDraft[]>(() => draftsOf(areas));
  const problem = layoutProblem(draft);
  const event = data?.event;
  const spaces = countSlots(draft);
  const price = event && !locked ? eventPrice(new Date(event.startsAt), new Date(event.endsAt), spaces) : null;

  const submit = async () => {
    await save.mutateAsync(draft).then(onClose, () => undefined);
  };

  return (
    <Modal
      title="Edit parking layout"
      open={open}
      width={960}
      onCancel={onClose}
      destroyOnHidden
      okText="Save layout"
      onOk={submit}
      okButtonProps={{ disabled: problem !== null, loading: save.isPending }}
    >
      <Alert
        type={locked ? "info" : "success"}
        showIcon
        className="!mb-4"
        title={
          locked
            ? "This event is being paid for, so spaces can only be removed. You can still rename and move areas. A space with a car in it cannot be removed."
            : `Before payment you can redraw freely and the price follows${price === null ? "" : `: ${spaces} spaces · ${formatRupees(price)}`}.`
        }
      />
      <ParkingLayoutEditor value={draft} onChange={setDraft} countsLocked={locked} />
      {problem && <p className="mt-3 text-red-text">{problem}</p>}
    </Modal>
  );
}

export default function EventParkingPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const { data, isLoading, isError, refetch } = useParking(eventId);
  const areas = useMemo(() => data?.areas ?? [], [data]);
  const [isEditing, setIsEditing] = useState(false);
  const exit = useExitGate(eventId);
  const [selected, setSelected] = useState<ParkingSlotView | null>(null);

  const slotsByKey = useMemo(() => new Map(areas.flatMap((area) => area.slots.map((slot) => [slot.id, slot] as const))), [areas]);
  const total = slotsByKey.size;
  const taken = useMemo(() => [...slotsByKey.values()].filter((slot) => slot.occupant).length, [slotsByKey]);
  const canvas = canvasSize(areas);

  const markExit = async () => {
    if (!selected?.occupant) return;
    await exit.mutateAsync(selected.occupant.id).then(() => setSelected(null), () => undefined);
  };

  return (
    <>
      <EventPageHeader
        eventId={eventId}
        title="Parking"
        subtitle="Every space as drawn for this event. Red is taken, green is free."
        actions={
          data && (
            <Button size="large" icon={<EditOutlined />} onClick={() => setIsEditing(true)}>
              Edit layout
            </Button>
          )
        }
      />

      {isError ? (
        <Card>
          <LoadFailed onRetry={() => refetch()} />
        </Card>
      ) : isLoading ? (
        <Card>
          <Skeleton active paragraph={{ rows: 6 }} />
        </Card>
      ) : total === 0 ? (
        <Card>
          <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="This event has no parking spaces drawn." />
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <div className="flex flex-wrap items-center gap-6">
              <div>
                <p className="text-3xl font-bold text-primary-text">
                  {taken} <span className="text-lg font-normal text-text-dim">of {total} taken</span>
                </p>
                <p className="text-text-dim">{total - taken} free</p>
              </div>
              <Progress percent={Math.round((taken / total) * 100)} status={taken === total ? "exception" : "normal"} className="!min-w-[200px] !flex-1" />
            </div>
            {taken === total && <Alert type="warning" showIcon className="!mt-4" title="The parking is full. Cars can enter again once one leaves." />}
          </Card>

          <Card title="Layout">
            <div className="overflow-auto" style={{ maxHeight: 640 }}>
              <div className="relative" style={{ width: canvas.width, height: canvas.height }}>
                {areas.map((area) => (
                  <ParkingAreaBlock
                    key={area.id}
                    name={area.name}
                    rows={rowsOf(area)}
                    posX={area.posX}
                    posY={area.posY}
                    onSlotClick={(slot) => setSelected(slotsByKey.get(slot.key) ?? null)}
                  />
                ))}
              </div>
            </div>
          </Card>
        </div>
      )}

      {data && isEditing && <EditLayoutModal eventId={eventId} areas={areas} locked={data.layoutLocked} open onClose={() => setIsEditing(false)} />}

      <Modal title={selected ? `Space ${selected.label}` : ""} open={selected !== null} onCancel={() => setSelected(null)} footer={null} destroyOnHidden>
        {selected?.occupant ? (
          <>
            <Descriptions
              bordered
              size="small"
              column={1}
              className="mb-5"
              items={[
                { key: "plate", label: "Number plate", children: selected.occupant.plateNumber },
                { key: "since", label: "Entered at", children: selected.occupant.entryTime ? formatDateTime(selected.occupant.entryTime) : "N/A" },
                { key: "contact", label: "Driver contact", children: selected.occupant.eventPhone ?? "N/A" },
              ]}
            />
            <Button type="primary" size="large" block icon={<LogoutOutlined />} loading={exit.isPending} onClick={markExit}>
              Mark exit and free the space
            </Button>
          </>
        ) : (
          <p className="text-text-dim">This space is free. The next car admitted at the gate gets the first free space in order.</p>
        )}
      </Modal>
    </>
  );
}
