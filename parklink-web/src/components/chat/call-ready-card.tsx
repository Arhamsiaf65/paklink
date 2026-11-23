import { Button } from "antd";
import { PhoneOutlined } from "@ant-design/icons";

/** Shown to a scanner who chose "Anonymous Call": one clear tap to start ringing (a tap also unlocks call audio). */
export function CallReadyCard({ onStart }: { onStart: () => void }) {
  return (
    <section className="my-4 rounded-3xl border border-line bg-card p-5 text-center shadow-sm" aria-label="Call the owner">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-primary-soft text-2xl text-primary-text" aria-hidden="true">
        <PhoneOutlined />
      </span>
      <p className="mb-0 mt-3 text-lg font-semibold text-text">Ready to call the owner</p>
      <p className="mb-4 mt-1 text-sm text-text-dim">The owner has been alerted and can see where you are. Your number stays private.</p>
      <Button type="primary" size="large" block icon={<PhoneOutlined />} onClick={onStart}>
        Start call
      </Button>
    </section>
  );
}
