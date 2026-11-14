"use client";

import { useMemo, useState } from "react";
import { Avatar, Card, Empty, Input, Table, Tag, type TableProps } from "antd";
import { CrownOutlined, SearchOutlined, UserOutlined } from "@ant-design/icons";
import { AdminLayout } from "@/components/AdminLayout";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { usePlatformUsers } from "@/hooks/use-admin-data";
import { formatDate } from "@/lib/dates";
import { initials } from "@/lib/utils";
import type { PlatformUser } from "@/services/admin.service";
import { tablePagination } from "@/lib/pagination";

const COLUMNS: TableProps<PlatformUser>["columns"] = [
  {
    title: "User",
    dataIndex: "displayName",
    render: (name: string | null) => (
      <span className="flex items-center gap-3">
        <Avatar className="!bg-primary-soft !font-semibold !text-primary-text">{initials(name)}</Avatar>
        <span className="font-medium text-text">{name || "Unknown"}</span>
      </span>
    ),
  },
  { title: "Phone", dataIndex: "phoneNumber", render: (phone: string | null) => (phone ? <span className="font-mono">{phone}</span> : "—") },
  {
    title: "Role",
    dataIndex: "systemRole",
    render: (role: string) =>
      role === "ADMIN" ? (
        <Tag color="gold" icon={<CrownOutlined />} className="!m-0">
          Admin
        </Tag>
      ) : (
        <Tag icon={<UserOutlined />} className="!m-0">
          {role.charAt(0) + role.slice(1).toLowerCase()}
        </Tag>
      ),
  },
  { title: "Joined", dataIndex: "createdAt", render: (createdAt: string) => formatDate(createdAt) },
  { title: "Vehicles", key: "assets", align: "right", render: (_, user) => user._count.assets },
  { title: "Orders", key: "orders", align: "right", render: (_, user) => user._count.orders },
];

export default function UsersPage() {
  const { data: users = [], isLoading, isError, refetch } = usePlatformUsers();
  const [search, setSearch] = useState("");

  const visible = useMemo(() => {
    const term = search.trim().toLowerCase();
    if (!term) return users;
    return users.filter((user) => user.displayName?.toLowerCase().includes(term) || user.phoneNumber?.includes(term));
  }, [users, search]);

  return (
    <AdminLayout>
      <PageHeader
        homeHref="/"
        breadcrumb={[{ title: "Management" }, { title: "Users" }]}
        title="Users & Staff"
        subtitle="Everyone registered on PakLink, with their role and activity."
        actions={
          <Input
            allowClear
            prefix={<SearchOutlined className="text-text-faint" />}
            placeholder="Search users..."
            value={search}
            onChange={(changeEvent) => setSearch(changeEvent.target.value)}
            className="!w-72"
            aria-label="Search users by name or phone"
          />
        }
      />

      <Card styles={{ body: { padding: 0 } }}>
        <Table
          className="paklink-table"
          rowKey="id"
          columns={COLUMNS}
          dataSource={visible}
          loading={isLoading}
          pagination={tablePagination("users")}
          scroll={{ x: 860 }}
          locale={{ emptyText: isError ? <LoadFailed onRetry={() => refetch()} /> : <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description="No users found" /> }}
        />
      </Card>
    </AdminLayout>
  );
}
