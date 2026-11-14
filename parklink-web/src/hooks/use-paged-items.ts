"use client";

import { useEffect, useMemo, useState } from "react";
import { DEFAULT_PAGE_SIZE, PAGE_SIZE_OPTIONS, rangeText } from "@/lib/pagination";

/**
 * Pages any list rendered as cards (vehicles, stickers). Returns the current page's items and the
 * props for <ListPagination>. When the list shrinks (a filter, a delete) the page is pulled back into range.
 */
interface PagedItemsOptions {
  pageSize?: number;
  /** Grids with three columns page in multiples of three so the last row is never half empty. */
  pageSizeOptions?: number[];
}

export function usePagedItems<T>(
  items: T[],
  noun: string,
  { pageSize = DEFAULT_PAGE_SIZE, pageSizeOptions = PAGE_SIZE_OPTIONS }: PagedItemsOptions = {},
) {
  const [page, setPage] = useState(1);
  const [size, setSize] = useState(pageSize);
  const lastPage = Math.max(1, Math.ceil(items.length / size));

  useEffect(() => {
    if (page > lastPage) setPage(lastPage);
  }, [page, lastPage]);

  const pageItems = useMemo(() => items.slice((page - 1) * size, page * size), [items, page, size]);

  return {
    pageItems,
    pagination: {
      current: Math.min(page, lastPage),
      pageSize: size,
      total: items.length,
      pageSizeOptions,
      showSizeChanger: true,
      showTotal: rangeText(noun),
      onChange: (nextPage: number, nextSize: number) => {
        setSize(nextSize);
        setPage(nextSize === size ? nextPage : 1);
      },
    },
  };
}
