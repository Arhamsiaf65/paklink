import { Pagination, type PaginationProps } from "antd";
import { cn } from "@/lib/utils";

/** Page controls under a card grid, aligned like a table's (see usePagedItems in lib/pagination). */
export function ListPagination({ className, ...props }: PaginationProps & { className?: string }) {
  return <Pagination {...props} className={cn("!mt-6 flex justify-end", className)} />;
}
