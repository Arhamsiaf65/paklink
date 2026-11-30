import { Skeleton } from "antd";

/**
 * Placeholder for the content area while a page or the session is loading. It only fills the space to the right of
 * the sidebar, so the navigation and header stay put instead of the whole screen flashing to a spinner.
 */
export function ContentLoader() {
  return (
    <div role="status" aria-live="polite" aria-label="Loading" className="space-y-8">
      <div className="space-y-3">
        <Skeleton.Input active size="small" className="!w-48" />
        <Skeleton.Input active size="large" className="!w-72" />
        <Skeleton active title={false} paragraph={{ rows: 1, width: "60%" }} />
      </div>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 3 }, (_, index) => (
          <div key={index} className="rounded-[20px] border border-line bg-card p-6">
            <Skeleton active avatar={{ shape: "square", size: 56 }} paragraph={{ rows: 3 }} />
          </div>
        ))}
      </div>
    </div>
  );
}
