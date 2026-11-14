import { Tooltip } from "antd";
import { ScanOutlined } from "@ant-design/icons";
import { LinkButton } from "@/components/ui/link-button";

export const SCAN_HREF = "/scan";

/** Round icon button that opens the QR scanner; used in the site navbar and the dashboard header. */
export function ScanButton() {
  return (
    <Tooltip title="Scan a PakLink QR">
      <LinkButton href={SCAN_HREF} shape="circle" size="large" type="text" icon={<ScanOutlined />} aria-label="Scan a PakLink QR code" />
    </Tooltip>
  );
}
