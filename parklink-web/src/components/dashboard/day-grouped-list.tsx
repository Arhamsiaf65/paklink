import { Fragment, type ReactNode } from "react";
import { Empty } from "antd";
import { dayKey, formatDayHeading } from "@/lib/dates";

interface DayGroupedListProps<T> {
  /** Newest first. */
  items: T[];
  getDate: (item: T) => string;
  getKey: (item: T) => string;
  renderItem: (item: T) => ReactNode;
  emptyText: string;
}

/** Rows under "Today" / "Yesterday" / date headings, in Pakistan time. */
export function DayGroupedList<T>({ items, getDate, getKey, renderItem, emptyText }: DayGroupedListProps<T>) {
  if (items.length === 0) {
    return <Empty className="!py-10" image={Empty.PRESENTED_IMAGE_SIMPLE} description={emptyText} />;
  }

  return (
    <ul>
      {items.map((item, index) => {
        const day = dayKey(getDate(item));
        const previous = items[index - 1];
        const startsNewDay = previous === undefined || day !== dayKey(getDate(previous));
        return (
          <Fragment key={getKey(item)}>
            {startsNewDay && (
              <li className="px-6 py-2.5 bg-paper-dim border-b border-line text-sm font-semibold text-text">
                {formatDayHeading(getDate(item))}
              </li>
            )}
            <li className="px-6 py-4 border-b border-line last:border-b-0">{renderItem(item)}</li>
          </Fragment>
        );
      })}
    </ul>
  );
}
