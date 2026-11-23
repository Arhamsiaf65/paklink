"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Avatar, Button, Card, Empty, Form, Input, Modal, Select, Tag, type TableProps } from "antd";
import { SafetyOutlined, ScanOutlined, SettingOutlined, UserAddOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { EventPageHeader } from "@/components/events/event-page-header";
import { AppTable } from "@/components/ui/app-table";
import { LoadFailed } from "@/components/ui/load-failed";
import { useCreateEventStaff, useEventStaff } from "@/hooks/use-event-staff";
import { formatDate } from "@/lib/dates";
import { initials } from "@/lib/utils";
import type { EventStaffMember, NewEventStaffMember, StaffRole } from "@/services/event-staff.service";
import { pakistaniMobileRule, PHONE_PLACEHOLDER } from "@/lib/phone";
import { tablePagination } from "@/lib/pagination";

const ROLES: Record<StaffRole, { label: string; color: string; icon: ReactNode }> = {
  GATEKEEPER: { label: "Gatekeeper", color: "blue", icon: <ScanOutlined /> },
  SECURITY: { label: "Security", color: "red", icon: <SafetyOutlined /> },
  ORGANIZER: { label: "Organiser", color: "green", icon: <SettingOutlined /> },
};

const MIN_TEMPORARY_PASSWORD_LENGTH = 6;

const COLUMNS: TableProps<EventStaffMember>["columns"] = [
  {
    title: "Name",
    dataIndex: "name",
    render: (name: string) => (
      <span className="flex items-center gap-3">
        <Avatar className="!bg-primary-soft !text-primary-text !font-semibold">{initials(name)}</Avatar>
        <span className="font-medium text-text">{name}</span>
      </span>
    ),
  },
  { title: "Phone (login ID)", dataIndex: "phoneNumber", render: (phone: string) => <span className="font-mono">{phone}</span> },
  { title: "Username", key: "username", render: (_, member) => member.user?.userName ?? "—" },
  {
    title: "Role",
    dataIndex: "role",
    render: (role: StaffRole) => (
      <Tag color={ROLES[role]?.color} icon={ROLES[role]?.icon} className="!m-0">
        {ROLES[role]?.label ?? role}
      </Tag>
    ),
  },
  { title: "Added", dataIndex: "createdAt", render: (createdAt: string) => formatDate(createdAt) },
];

function AddStaffModal({ eventId, open, onClose }: { eventId: string; open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<NewEventStaffMember>();
  const createStaff = useCreateEventStaff(eventId);

  // Errors (e.g. phone number already registered) are reported by the hook; the modal stays open to fix them.
  const submit = (values: NewEventStaffMember) => {
    createStaff.mutate(
      { ...values, name: values.name.trim() },
      {
        onSuccess: () => {
          form.resetFields();
          onClose();
        },
      },
    );
  };

  return (
    <Modal
      title="Create staff account"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="submit" type="primary" htmlType="submit" form="add-staff" loading={createStaff.isPending}>
          Create account
        </Button>,
      ]}
    >
      <p className="mt-2 mb-5 text-text-dim">
        Staff sign in to PakLink with this phone number and password, and only see the gate scanner or incidents.
      </p>
      <Form form={form} id="add-staff" name="add-staff" layout="vertical" initialValues={{ role: "GATEKEEPER" }} onFinish={submit}>
        <Form.Item name="name" label="Full name" rules={[{ required: true, whitespace: true, message: "Enter their name." }]}>
          <Input placeholder="John Doe" maxLength={60} />
        </Form.Item>
        <Form.Item
          name="phoneNumber"
          label="Phone number (login ID)"
          rules={[
            { required: true, message: "Enter their phone number." },
            pakistaniMobileRule,
          ]}
        >
          <Input placeholder={PHONE_PLACEHOLDER} maxLength={16} inputMode="tel" />
        </Form.Item>
        <Form.Item name="role" label="Role" rules={[{ required: true, message: "Choose a role." }]}>
          <Select
            options={[
              { value: "GATEKEEPER", label: "Gatekeeper (scanner access)" },
              { value: "SECURITY", label: "Security (incident access)" },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="password"
          label="Temporary password"
          rules={[
            { required: true, message: "Set a temporary password." },
            { min: MIN_TEMPORARY_PASSWORD_LENGTH, message: `Use at least ${MIN_TEMPORARY_PASSWORD_LENGTH} characters.` },
          ]}
          className="!mb-0"
        >
          <Input.Password placeholder="Share this with the staff member" autoComplete="new-password" />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function EventStaffPage() {
  const params = useParams();
  const eventId = params.eventId as string;
  const { data: staff = [], isLoading, isError, refetch } = useEventStaff(eventId);
  const [isAddOpen, setIsAddOpen] = useState(false);

  return (
    <>
      <EventPageHeader
        eventId={eventId}
        title="Event staff"
        subtitle="Gatekeepers and security personnel working this event."
        actions={
          <Button type="primary" size="large" icon={<UserAddOutlined />} onClick={() => setIsAddOpen(true)}>
            Add staff member
          </Button>
        }
      />

      <Card styles={{ body: { padding: 0 } }}>
        <AppTable
          rowKey="id"
          columns={COLUMNS}
          dataSource={staff}
          loading={isLoading}
          pagination={tablePagination("staff members")}
          scroll={{ x: 760 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No staff accounts yet" /> }}
        />
      </Card>

      <AddStaffModal eventId={eventId} open={isAddOpen} onClose={() => setIsAddOpen(false)} />
    </>
  );
}
