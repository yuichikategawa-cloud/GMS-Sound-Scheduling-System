import { ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight } from "lucide-react";
import type { ChangeEvent } from "react";
import "./PaginationControls.css";

type PaginationControlsProps = {
  page: number;
  pageCount: number;
  onPageChange: (page: number) => void;
  summary?: string;
  label: string;
  className?: string;
};

export default function PaginationControls({
  page,
  pageCount,
  onPageChange,
  summary,
  label,
  className = "",
}: PaginationControlsProps) {
  const goToPage = (value: number) => {
    if (!Number.isFinite(value)) return;
    onPageChange(Math.min(pageCount, Math.max(1, Math.trunc(value))));
  };
  const handleInput = (event: ChangeEvent<HTMLInputElement>) => {
    if (event.target.value === "") return;
    goToPage(Number(event.target.value));
  };

  return (
    <nav className={`pagination-controls ${className}`.trim()} aria-label={label}>
      {summary && <span className="pagination-summary">{summary}</span>}
      <div className="pagination-actions">
        <button type="button" className="btn secondary tiny" disabled={page <= 1} onClick={() => goToPage(1)} aria-label="First page">{className.includes("notification-pagination") ? <ChevronsLeft size={18} aria-hidden="true"/> : "First"}</button>
        <button type="button" className="btn secondary tiny" disabled={page <= 1} onClick={() => goToPage(page - 1)} aria-label="Previous page">{className.includes("notification-pagination") ? <ChevronLeft size={18} aria-hidden="true"/> : "Previous"}</button>
        <label className="pagination-jump">
          <span>Page</span>
          <input type="number" inputMode="numeric" min={1} max={pageCount} step={1} value={page} onChange={handleInput} aria-label={`Jump to page, 1 to ${pageCount}`} />
          <span>of {pageCount}</span>
        </label>
        <button type="button" className="btn secondary tiny" disabled={page >= pageCount} onClick={() => goToPage(page + 1)} aria-label="Next page">{className.includes("notification-pagination") ? <ChevronRight size={18} aria-hidden="true"/> : "Next"}</button>
        <button type="button" className="btn secondary tiny" disabled={page >= pageCount} onClick={() => goToPage(pageCount)} aria-label="Last page">{className.includes("notification-pagination") ? <ChevronsRight size={18} aria-hidden="true"/> : "Last"}</button>
      </div>
    </nav>
  );
}
