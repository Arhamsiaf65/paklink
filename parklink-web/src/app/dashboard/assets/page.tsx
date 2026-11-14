"use client";

import { Suspense, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Button, Card, Col, Empty, Form, Input, Modal, Popconfirm, Row, Skeleton, Switch, Tag, Tooltip } from "antd";
import { AlertOutlined, CarOutlined, DeleteOutlined, MessageOutlined, PhoneOutlined, PlusOutlined } from "@ant-design/icons";
import type { ReactNode } from "react";
import { PageHeader } from "@/components/shell";
import { LoadFailed } from "@/components/ui/load-failed";
import { useAssets, useCreateVehicle, useDeleteAsset, useUpdateAssetSettings } from "@/hooks/use-assets";
import type { Asset, AssetPrivacySettings, NewVehicle } from "@/services/asset.service";
import { usePagedItems } from "@/hooks/use-paged-items";
import { ListPagination } from "@/components/ui/list-pagination";

interface PrivacyOption {
  field: keyof AssetPrivacySettings;
  icon: ReactNode;
  label: string;
  description: string;
}

const PRIVACY_OPTIONS: PrivacyOption[] = [
  { field: "allowCalls", icon: <PhoneOutlined />, label: "Allow Anonymous Calls", description: "Receive masked calls when scanned" },
  { field: "allowMessages", icon: <MessageOutlined />, label: "Allow Anonymous Messages", description: "Receive SMS alerts when scanned" },
  { field: "allowEmergencyAlerts", icon: <AlertOutlined />, label: "Allow Emergency Broadcast", description: "Notify your emergency contacts" },
];

function VehicleCard({ asset }: { asset: Asset }) {
  const deleteAsset = useDeleteAsset();
  const updateSettings = useUpdateAssetSettings();
  const vehicle = asset.vehicle;

  const toggle = (field: keyof AssetPrivacySettings, value: boolean) =>
    updateSettings.mutate({
      assetId: asset.id,
      settings: { allowCalls: asset.allowCalls, allowMessages: asset.allowMessages, allowEmergencyAlerts: asset.allowEmergencyAlerts, [field]: value },
    });

  return (
    <Card
      className="h-full"
      title={
        <div className="flex items-center gap-3 py-1">
          <span className="flex h-11 w-11 items-center justify-center rounded-md bg-primary-soft text-xl text-primary-text" aria-hidden="true">
            <CarOutlined />
          </span>
          <div className="min-w-0">
            <h3 className="text-base font-semibold text-text truncate">{asset.name}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <p className="font-mono text-sm font-normal text-text-dim">{vehicle?.registrationNumber ?? asset.type}</p>
              <Tag color={asset.stickers.length > 0 ? "success" : "default"} className="!m-0">
                {asset.stickers.length > 0 ? "Sticker attached" : "No sticker"}
              </Tag>
            </div>
          </div>
        </div>
      }
      extra={
        <Popconfirm
          title="Delete this vehicle?"
          description="Any attached stickers will be unlinked."
          okText="Delete"
          okButtonProps={{ danger: true, loading: deleteAsset.isPending }}
          onConfirm={() => deleteAsset.mutateAsync(asset.id)}
        >
          <Tooltip title="Delete vehicle">
            <Button type="text" danger icon={<DeleteOutlined />} aria-label={`Delete ${asset.name}`} />
          </Tooltip>
        </Popconfirm>
      }
    >
      {vehicle && (
        <dl className="mb-5 grid grid-cols-3 gap-3 rounded-md bg-paper px-4 py-3">
          {[
            { label: "Make", value: vehicle.make },
            { label: "Model", value: vehicle.model },
            { label: "Colour", value: vehicle.color },
          ].map((detail) => (
            <div key={detail.label} className="min-w-0">
              <dt className="text-xs text-text-faint">{detail.label}</dt>
              <dd className="truncate font-medium text-text" title={detail.value ?? undefined}>
                {detail.value || "—"}
              </dd>
            </div>
          ))}
        </dl>
      )}

      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-text-faint mb-2">Privacy &amp; alerts</p>
      <ul className="divide-y divide-line">
        {PRIVACY_OPTIONS.map((option) => {
          const switchId = `${asset.id}-${option.field}`;
          return (
            <li key={option.field} className="flex items-center justify-between gap-4 py-3">
              <label htmlFor={switchId} className="flex items-center gap-3 cursor-pointer min-w-0">
                <span className="text-lg text-text-dim" aria-hidden="true">
                  {option.icon}
                </span>
                <span className="min-w-0">
                  <span className="block text-sm font-medium text-text">{option.label}</span>
                  <span className="block text-xs text-text-dim">{option.description}</span>
                </span>
              </label>
              <Switch id={switchId} checked={asset[option.field]} onChange={(checked) => toggle(option.field, checked)} />
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function AddVehicleModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [form] = Form.useForm<NewVehicle>();
  const createVehicle = useCreateVehicle();

  const submit = async (values: NewVehicle) => {
    await createVehicle.mutateAsync({
      name: values.name.trim(),
      registrationNumber: values.registrationNumber.trim(),
      make: values.make?.trim() || undefined,
      model: values.model?.trim() || undefined,
      color: values.color?.trim() || undefined,
    });
    form.resetFields();
    onClose();
  };

  return (
    <Modal
      title="Add new vehicle"
      open={open}
      onCancel={onClose}
      destroyOnHidden
      footer={[
        <Button key="cancel" onClick={onClose}>
          Cancel
        </Button>,
        <Button key="save" type="primary" htmlType="submit" form="add-vehicle" loading={createVehicle.isPending}>
          Save vehicle
        </Button>,
      ]}
    >
      <Form form={form} id="add-vehicle" name="add-vehicle" layout="vertical" requiredMark onFinish={submit} className="!mt-4">
        <Form.Item name="name" label="Nickname" rules={[{ required: true, whitespace: true, message: "Give the vehicle a name." }]}>
          <Input placeholder="e.g. My Civic" maxLength={50} />
        </Form.Item>
        <Form.Item
          name="registrationNumber"
          label="Registration number"
          normalize={(value: string) => value.toUpperCase()}
          rules={[{ required: true, whitespace: true, message: "Enter the number plate." }]}
        >
          <Input placeholder="e.g. LEB-1234" maxLength={20} />
        </Form.Item>
        <Row gutter={16}>
          <Col span={12}>
            <Form.Item name="make" label="Make">
              <Input placeholder="e.g. Honda" maxLength={40} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name="model" label="Model">
              <Input placeholder="e.g. Civic" maxLength={40} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="color" label="Color" className="!mb-0">
          <Input placeholder="e.g. Black" maxLength={30} />
        </Form.Item>
      </Form>
    </Modal>
  );
}

/** `?action=add` (see ADD_VEHICLE_HREF) opens the add form straight away. */
function AssetsContent() {
  const { data: assets, isLoading, isError, refetch } = useAssets();
  const { pageItems: pagedAssets, pagination } = usePagedItems(assets ?? [], "vehicles");
  const searchParams = useSearchParams();
  const [isAddOpen, setIsAddOpen] = useState(() => searchParams.get("action") === "add");

  const addButton = (
    <Button type="primary" size="large" icon={<PlusOutlined />} onClick={() => setIsAddOpen(true)}>
      Add vehicle
    </Button>
  );

  return (
    <>
      <PageHeader
        breadcrumb={[{ title: "Protection" }, { title: "My vehicles" }]}
        title="My vehicles"
        subtitle="Manage your vehicles and how people can reach you about them."
        actions={addButton}
      />

      {isLoading ? (
        <Row gutter={[24, 24]}>
          {[0, 1].map((placeholder) => (
            <Col key={placeholder} xs={24} lg={12}>
              <Card>
                <Skeleton active avatar paragraph={{ rows: 4 }} />
              </Card>
            </Col>
          ))}
        </Row>
      ) : assets && assets.length > 0 ? (
        <>
          <Row gutter={[24, 24]}>
            {pagedAssets.map((asset) => (
              <Col key={asset.id} xs={24} lg={12}>
                <VehicleCard asset={asset} />
              </Col>
            ))}
          </Row>
          <ListPagination {...pagination} />
        </>
      ) : (
        isError ? (
          <Card>
            <LoadFailed onRetry={() => refetch()} what="your vehicles" />
          </Card>
        ) : (
          <Card>
            <Empty
              className="!py-8"
              description={
                <>
                  <span className="block font-semibold text-text">No vehicles yet</span>
                  <span className="text-text-dim">Add a vehicle to link it to your PakLink stickers.</span>
                </>
              }
            >
              {addButton}
            </Empty>
          </Card>
        )
      )}

      <AddVehicleModal open={isAddOpen} onClose={() => setIsAddOpen(false)} />
    </>
  );
}

export default function AssetsPage() {
  return (
    <Suspense fallback={null}>
      <AssetsContent />
    </Suspense>
  );
}
