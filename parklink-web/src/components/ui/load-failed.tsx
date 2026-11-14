import { Button, Empty } from "antd";
import { ReloadOutlined } from "@ant-design/icons";

/**
 * Fills the space where data should be when it could not be loaded. The reason itself is
 * already shown as a toast; this keeps the page from looking empty and offers a retry.
 */
export function LoadFailed({ onRetry, what = "this" }: { onRetry: () => void; what?: string }) {
  return (
    <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={`Couldn't load ${what}.`} className="!py-6">
      <Button icon={<ReloadOutlined />} onClick={onRetry}>
        Try again
      </Button>
    </Empty>
  );
}
