import type { TablePaginationConfig } from "antd";

/** Every list in the app pages the same way: 10 rows by default, 10 / 20 / 50 to choose from. */
export const DEFAULT_PAGE_SIZE = 10;
export const PAGE_SIZE_OPTIONS = [10, 20, 50];

/** "1–10 of 23 orders" under every paged list. */
export const rangeText = (noun: string) => (total: number, [from, to]: [number, number]) =>
  total === 0 ? `No ${noun}` : `${from}–${to} of ${total} ${noun}`;

/** Pagination for an antd Table, e.g. `pagination={tablePagination("orders")}`. */
export function tablePagination(noun: string, pageSize = DEFAULT_PAGE_SIZE): TablePaginationConfig {
  return {
    defaultPageSize: pageSize,
    pageSizeOptions: PAGE_SIZE_OPTIONS,
    showSizeChanger: true,
    showTotal: rangeText(noun),
  };
}
