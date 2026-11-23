"use client";

import { useState } from "react";
import { Avatar, Button, Card, Empty, Form, Input, Modal, Popconfirm, Select, Tooltip, type TableProps } from "antd";
import { DeleteOutlined, UserAddOutlined } from "@ant-design/icons";
import { AppTable } from "@/components/ui/app-table";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { useContacts, useCreateContact, useDeleteContact } from "@/hooks/use-contacts";
import { initials } from "@/lib/utils";
import type { EmergencyContact } from "@/services/contact.service";
import { tablePagination } from "@/lib/pagination";

const RELATIONSHIPS = [
  "Mother",
  "Father",
  "Son",
  "Daughter",
  "Brother",
  "Sister",
  "Husband",
  "Wife",
  "Friend",
  "Colleague",
  "Relative",
  "Other",
];

interface ContactFormValues {
  name: string;
  /** The ten digits after +92. */
  localNumber: string;
  relationship: string;
}

function RemoveContactButton({ contact }: { contact: EmergencyContact }) {
  const deleteContact = useDeleteContact();
  return (
    <Popconfirm
      title={`Remove ${contact.name}?`}
      description="They will no longer get emergency alerts about your vehicles."
      okText="Remove"
      okButtonProps={{ danger: true, loading: deleteContact.isPending }}
      onConfirm={() => deleteContact.mutateAsync(contact.id)}
    >
      <Tooltip title="Remove contact">
        <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Remove ${contact.name}`} />
      </Tooltip>
    </Popconfirm>
  );
}

const COLUMNS: TableProps<EmergencyContact>["columns"] = [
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
  { title: "Relationship", dataIndex: "relationship", render: (relationship: string | null) => relationship || "Emergency contact" },
  { title: "Phone", dataIndex: "phoneNumber", render: (phone: string) => <span className="font-mono">{phone}</span> },
  { title: "Actions", key: "actions", align: "right", render: (_, contact) => <RemoveContactButton contact={contact} /> },
];

function AddContactModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<ContactFormValues>();
  const createContact = useCreateContact();

  const submit = async (values: ContactFormValues) => {
    await createContact.mutateAsync({
      name: values.name.trim(),
      phoneNumber: `+92${values.localNumber}`,
      relationship: values.relationship,
    });
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title="Add emergency contact"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="save" type="primary" htmlType="submit" form="add-contact" loading={createContact.isPending}>
          Save contact
        </Button>,
      ]}
    >
      <Form form={form} id="add-contact" name="add-contact" layout="vertical" onFinish={submit} className="!mt-4">
        <Form.Item name="name" label="Full name" rules={[{ required: true, whitespace: true, message: "Enter their name." }]}>
          <Input placeholder="e.g. Ayesha Khan" maxLength={60} />
        </Form.Item>
        <Form.Item
          name="localNumber"
          label="Phone number"
          normalize={(value: string) => value.replace(/\D/g, "")}
          rules={[
            { required: true, message: "Enter their mobile number." },
            { pattern: /^3\d{9}$/, message: "Use a Pakistani mobile number, e.g. 3001234567." },
          ]}
        >
          <Input prefix={<span className="text-text-dim">+92</span>} placeholder="3xxxxxxxxx" maxLength={10} inputMode="numeric" />
        </Form.Item>
        <Form.Item name="relationship" label="Relationship" rules={[{ required: true, message: "Choose how you know them." }]} className="!mb-0">
          <Select placeholder="Select relationship" options={RELATIONSHIPS.map((value) => ({ value, label: value }))} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

export default function ContactsPage() {
  const { data: contacts = [], isLoading, isError, refetch } = useContacts();
  const [isAddOpen, setIsAddOpen] = useState(false);

  return (
    <>
      <PageHeader
        breadcrumb={[{ title: "Protection" }, { title: "Contacts" }]}
        title="Emergency contacts"
        subtitle='People who get an SMS with your vehicle details and location when someone scans your car and chooses "Emergency Broadcast", for example after a collision.'
        actions={
          <Button type="primary" size="large" icon={<UserAddOutlined />} onClick={() => setIsAddOpen(true)}>
            Add contact
          </Button>
        }
      />


      <Card styles={{ body: { padding: 0 } }}>
        <AppTable
          rowKey="id"
          columns={COLUMNS}
          dataSource={contacts}
          loading={isLoading}
          pagination={tablePagination("contacts")}
          scroll={{ x: 640 }}
          locale={{
            emptyText: isError ? (
              <LoadFailed onRetry={() => refetch()} what="your contacts" />
            ) : (
              <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No emergency contacts yet. We recommend adding at least one." />
            ),
          }}
        />
      </Card>

      <AddContactModal open={isAddOpen} onClose={() => setIsAddOpen(false)} />
    </>
  );
}
