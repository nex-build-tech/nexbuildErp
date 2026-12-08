import React from "react";
import { ChevronLeftIcon, ChevronRightIcon } from "@heroicons/react/24/outline";

import { Select } from "@/components/ui";
export interface PaginationState<T = any> {
  currentPage: number;
  pageSize: number;
  totalItems: number;
  totalPages?: number;
  paginatedItems?: T[];
  pagedItems?: T[];
  setCurrentPage: (page: number) => void;
  setPageSize?: (pageSize: number) => void;
  setPage?: (page: number) => void;
}

export interface TablePaginationProps {
  currentPage?: number;
  pageSize?: number;
  totalItems?: number;
  onPageChange?: (page: number) => void;
  onPageSizeChange?: (pageSize: number) => void;
  pageSizeOptions?: number[];
  className?: string;
  pagination?: PaginationState;
}

export function TablePagination(props: TablePaginationProps) {
  const {
    pageSizeOptions = [10, 20, 50, 100],
    className = "",
    pagination,
  } = props;

  const currentPage = pagination ? pagination.currentPage : (props.currentPage ?? 1);
  const pageSize = pagination ? pagination.pageSize : (props.pageSize ?? 10);
  const totalItems = pagination ? pagination.totalItems : (props.totalItems ?? 0);
  const onPageChange = pagination
    ? (pagination.setCurrentPage || pagination.setPage || (() => {}))
    : (props.onPageChange ?? (() => {}));
  const onPageSizeChange = pagination?.setPageSize ?? props.onPageSizeChange;

  const safeTotalItems = Number.isFinite(totalItems) ? Math.max(0, totalItems) : 0;
  const safePageSize = Number.isFinite(pageSize) && pageSize > 0 ? pageSize : 10;
  const totalPages = Math.max(1, Math.ceil(safeTotalItems / safePageSize));
  const validCurrentPage = Math.min(Math.max(1, Number.isFinite(currentPage) ? currentPage : 1), totalPages);

  const startItem = safeTotalItems === 0 ? 0 : (validCurrentPage - 1) * safePageSize + 1;
  const endItem = Math.min(validCurrentPage * safePageSize, safeTotalItems);

  // Generate page numbers to show
  const getPages = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 7) {
      for (let i = 1; i <= totalPages; i++) pages.push(i);
    } else {
      if (validCurrentPage <= 4) {
        pages.push(1, 2, 3, 4, 5, "...", totalPages);
      } else if (validCurrentPage >= totalPages - 3) {
        pages.push(1, "...", totalPages - 4, totalPages - 3, totalPages - 2, totalPages - 1, totalPages);
      } else {
        pages.push(1, "...", validCurrentPage - 1, validCurrentPage, validCurrentPage + 1, "...", totalPages);
      }
    }
    return pages;
  };

  return (
    <div
      className={`flex flex-col sm:flex-row items-center justify-between gap-3 px-4 py-3 bg-white dark:bg-dark-800 border-t border-slate-200 dark:border-dark-700 text-xs text-slate-500 dark:text-dark-300 ${className}`}
    >
      {/* Left: Info & Page Size */}
      <div className="flex items-center gap-3">
        <span>
          Showing <strong className="font-semibold text-slate-800 dark:text-dark-100">{startItem}</strong> to{" "}
          <strong className="font-semibold text-slate-800 dark:text-dark-100">{endItem}</strong> of{" "}
          <strong className="font-semibold text-slate-800 dark:text-dark-100">{safeTotalItems}</strong> entries
        </span>

        {onPageSizeChange && (
          <div className="flex items-center gap-1.5 ml-2">
            <span>Show</span>
            <Select
              value={safePageSize}
              onChange={(e) => {
                onPageSizeChange(Number(e.target.value));
                onPageChange(1);
              }}
              className="h-7 px-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-dark-600 bg-white dark:bg-dark-700 text-slate-700 dark:text-dark-200 focus:outline-none"
            >
              {pageSizeOptions.map((opt) => (
                <option key={opt} value={opt}>
                  {opt}
                </option>
              ))}
            </Select>
          </div>
        )}
      </div>

      {/* Right: Page Buttons */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onPageChange(validCurrentPage - 1)}
          disabled={validCurrentPage <= 1}
          className="size-7 flex items-center justify-center rounded-lg border border-slate-200 dark:border-dark-700 text-slate-600 dark:text-dark-300 hover:bg-slate-50 dark:hover:bg-dark-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Previous Page"
        >
          <ChevronLeftIcon className="size-3.5" />
        </button>

        {getPages().map((p, idx) =>
          typeof p === "number" ? (
            <button
              key={idx}
              onClick={() => onPageChange(p)}
              className={`size-7 text-xs font-semibold rounded-lg transition-colors ${
                validCurrentPage === p
                  ? "bg-primary-600 text-white font-bold"
                  : "border border-slate-200 dark:border-dark-700 text-slate-700 dark:text-dark-200 hover:bg-slate-50 dark:hover:bg-dark-700"
              }`}
            >
              {p}
            </button>
          ) : (
            <span key={idx} className="px-1 text-slate-400">
              ...
            </span>
          )
        )}

        <button
          onClick={() => onPageChange(validCurrentPage + 1)}
          disabled={validCurrentPage >= totalPages}
          className="size-7 flex items-center justify-center rounded-lg border border-slate-200 dark:border-dark-700 text-slate-600 dark:text-dark-300 hover:bg-slate-50 dark:hover:bg-dark-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
          title="Next Page"
        >
          <ChevronRightIcon className="size-3.5" />
        </button>
      </div>
    </div>
  );
}

export function usePagination<T>(items: T[] = [], initialPageSize = 10) {
  const [currentPage, setCurrentPage] = React.useState(1);
  const [pageSize, setPageSize] = React.useState(initialPageSize);

  const safeItems = Array.isArray(items) ? items : [];

  // Reset to page 1 if safe
  const totalPages = Math.max(1, Math.ceil(safeItems.length / pageSize));
  const safePage = Math.min(Math.max(1, currentPage), totalPages);

  const paginatedItems = React.useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return safeItems.slice(start, start + pageSize);
  }, [safeItems, safePage, pageSize]);

  return {
    currentPage: safePage,
    pageSize,
    totalItems: safeItems.length,
    totalPages,
    paginatedItems,
    pagedItems: paginatedItems,
    setCurrentPage,
    setPageSize,
    setPage: setCurrentPage,
  };
}
