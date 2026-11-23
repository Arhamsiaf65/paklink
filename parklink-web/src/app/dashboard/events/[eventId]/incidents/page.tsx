"use client";

import { useMemo, useState } from "react";
import { useParams } from "next/navigation";
import { Button, Card, Descriptions, Empty, Input, Modal, Tabs, type TableProps } from "antd";
import { CheckOutlined, EyeOutlined } from "@ant-design/icons";
import { EventPageHeader } from "@/components/events/event-page-header";
import { AppTable } from "@/components/ui/app-table";
import { LoadFailed } from "@/components/ui/load-failed";
import { SeverityTag, StatusTag, statusLabel } from "@/components/ui/status-tag";
import { useEventIncidents, useResolveIncident } from "@/hooks/use-event-incidents";
import { formatDateTime } from "@/lib/dates";
import { CLOSED_INCIDENT_STATUSES, type EventIncident } from "@/services/incident.service";
import { tablePagination } from "@/lib/pagination";

type IncidentFilter = "ALL" | "OPEN" | "CLOSED";

const isClosed = (incident: EventIncident) => CLOSED_INCIDENT_STATUSES.has(incident.status);

function IncidentModal({ eventId, incident, onClose }: { eventId: string; incident: EventIncident | null; onClose: () => void }) {
  const [managementNotes, setManagementNotes] = useState("");
  const close = () => {
    setManagementNotes("");
    onClose();
  };
  const { mutate: resolveIncident, isPending } = useResolveIncident(eventId, close);
  const closed = incident ? isClosed(incident) : false;

  return (
    <Modal
      title={closed ? "Incident details" : "Resolve incident"}
      open={incident !== null}
      onCancel={close}
      onOk={closed ? close : () => incident && resolveIncident({ incidentId: incident.id, managementNotes })}
      confirmLoading={isPending}
      okText={closed ? "Close" : "Mark as Resolved"}
      cancelButtonProps={closed ? { className: "!hidden" } : undefined}
      destroyOnHidden
    >
      {incident && (
        <div className="space-y-4 pt-2">
          <Descriptions
            size="small"
            column={2}
            items={[
              { key: "vehicle", label: "Vehicle", children: incident.eventVehicle.plateNumber },
              { key: "space", label: "Parking space", children: incident.eventVehicle.slot?.label ?? "Not parked now" },
              { key: "severity", label: "Severity", children: <SeverityTag severity={incident.severity} /> },
              { key: "category", label: "Category", children: statusLabel(incident.category) },
              { key: "reported", label: "Reported", children: formatDateTime(incident.createdAt) },
            ]}
          />
          <div>
            <p className="text-sm font-medium text-text-dim mb-1">Issue reported</p>
            <p className="text-text">{incident.description}</p>
          </div>
          {incident.aiSummary && (
            <div>
              <p className="text-sm font-medium text-text-dim mb-1">Summary</p>
              <p className="text-text">{incident.aiSummary}</p>
            </div>
          )}
          {closed ? (
            <div>
              <p className="text-sm font-medium text-text-dim mb-1">
                Resolved {incident.resolvedAt && formatDateTime(incident.resolvedAt)}
              </p>
              <p className="text-text">{incident.managementNotes || "No management notes."}</p>
            </div>
          ) : (
            <div>
              <label htmlFor="management-notes" className="block text-sm font-medium text-text-dim mb-1">
                Management notes (optional)
              </label>
              <Input.TextArea
                id="management-notes"
                rows={3}
                maxLength={1000}
                value={managementNotes}
                onChange={(changeEvent) => setManagementNotes(changeEvent.target.value)}
                placeholder="e.g. Driver was contacted manually and moved the vehicle."
              />
            </div>
          )}
        </div>
      )}
    </Modal>
  );
}

export default function EventIncidentsPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const { data: incidents = [], isLoading, isError, refetch } = useEventIncidents(eventId);
  const [filter, setFilter] = useState<IncidentFilter>("ALL");
  const [selected, setSelected] = useState<EventIncident | null>(null);

  const closedCount = useMemo(() => incidents.filter(isClosed).length, [incidents]);
  const visible = filter === "ALL" ? incidents : incidents.filter((incident) => isClosed(incident) === (filter === "CLOSED"));

  const columns: TableProps<EventIncident>["columns"] = [
    {
      title: "Vehicle",
      dataIndex: "eventVehicle",
      render: (car: EventIncident["eventVehicle"]) => (
        <span className="font-semibold text-primary-text">
          {car.plateNumber}
          {car.slot && <span className="ml-2 font-normal text-text-dim">{car.slot.label}</span>}
        </span>
      ),
    },
    {
      title: "Issue",
      dataIndex: "description",
      ellipsis: true,
      render: (description: string, incident) => (
        <>
          <span className="block text-text truncate max-w-[320px]">{description}</span>
          <span className="block text-sm text-text-dim">{statusLabel(incident.category)}</span>
        </>
      ),
    },
    { title: "Severity", dataIndex: "severity", render: (severity: string) => <SeverityTag severity={severity} /> },
    { title: "Status", dataIndex: "status", render: (status: string) => <StatusTag status={status} /> },
    { title: "Reported", dataIndex: "createdAt", render: (createdAt: string) => formatDateTime(createdAt) },
    {
      title: "Actions",
      key: "actions",
      align: "right",
      render: (_, incident) =>
        isClosed(incident) ? (
          <Button size="small" icon={<EyeOutlined />} onClick={() => setSelected(incident)}>
            View
          </Button>
        ) : (
          <Button size="small" type="primary" icon={<CheckOutlined />} onClick={() => setSelected(incident)}>
            Resolve
          </Button>
        ),
    },
  ];

  return (
    <>
      <EventPageHeader eventId={eventId} title="Incidents" subtitle="Reports from guests and staff about parked vehicles." />

      <Tabs
        activeKey={filter}
        onChange={(key) => setFilter(key as IncidentFilter)}
        items={[
          { key: "ALL", label: `All (${incidents.length})` },
          { key: "OPEN", label: `Open (${incidents.length - closedCount})` },
          { key: "CLOSED", label: `Closed (${closedCount})` },
        ]}
      />

      <Card styles={{ body: { padding: 0 } }}>
        <AppTable
          rowKey="id"
          columns={columns}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("incidents")}
          scroll={{ x: 960 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No incidents reported" /> }}
        />
      </Card>

      <IncidentModal eventId={eventId} incident={selected} onClose={() => setSelected(null)} />
    </>
  );
}
