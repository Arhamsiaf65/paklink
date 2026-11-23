"use client";

import { useMemo } from "react";
import { Table, type TableProps } from "antd";
import type { ColumnsType } from "antd/es/table";

/** Gives every cell the text of its column heading, so the phone layout can print it as a label. */
function withCellLabels<T extends object>(columns: ColumnsType<T> | undefined): ColumnsType<T> | undefined {
  return columns?.map((column) => {
    const label = typeof column.title === "string" ? column.title : undefined;
    if (!label) return column;
    return {
      ...column,
      onCell: (record, index) => ({ ...column.onCell?.(record, index), "data-label": label }),
    };
  });
}

/**
 * The app's data table. On desktop it is a normal antd table; on phones (see `.app-table` in
 * globals.css) every row turns into a stacked card whose cells carry their column label, the
 * way list screens work in a mobile app instead of scrolling sideways.
 */
export function AppTable<T extends object>({ columns, className, ...rest }: TableProps<T>) {
  const labelledColumns = useMemo(() => withCellLabels(columns), [columns]);
  return <Table<T> {...rest} columns={labelledColumns} className={["paklink-table app-table", className].filter(Boolean).join(" ")} />;
}
