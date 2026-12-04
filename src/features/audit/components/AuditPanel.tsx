import { useEffect, useState } from "react";
import { ClipboardCheck, Download } from "lucide-react";
import { fmtDateTime } from "../../../shared/formatters";
import PaginationControls from "../../../shared/components/PaginationControls";
import "./AuditPanel.css";

export default function AuditPanel({
  logs,
  onDownload,
}: {
  logs: any[];
  onDownload: () => void;
}) {
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const pageCount = Math.max(1, Math.ceil(logs.length / pageSize));
  const visible = logs.slice((page - 1) * pageSize, page * pageSize);

  useEffect(() => {
    setPage(1);
  }, [logs.length]);

  return <>
    <div className="toolbar audit-toolbar">
      <div>
        <h2>System audit trail</h2>
        <p className="subtle">Showing up to 50 events from the last 14 days. Records older than 14 days can be downloaded; all audit data is automatically deleted after 30 days.</p>
      </div>
      <button className="btn secondary" onClick={onDownload}>
        <Download size={16} /> Download older records (15+ days)
      </button>
    </div>
    {logs.length === 0
      ? <div className="empty-state">
          <ClipboardCheck size={28} />
          <b>No audit activity in the last 14 days</b>
          <p>Older records, if available, can be downloaded using the button above.</p>
        </div>
      : <>
          <div className="people-list">
            {visible.map(log => <div className="audit-row" key={log.id}>
              <div>
                <b>{log.action} · {log.table_name}</b>
                <small>Record: {log.record_id}</small>
                <small>{fmtDateTime(log.created_at)}</small>
              </div>
              <span>{log.actor_id ? "User " + String(log.actor_id).slice(0, 8) : "System"}</span>
            </div>)}
          </div>
          <PaginationControls className="audit-pagination" page={page} pageCount={pageCount} onPageChange={setPage} summary={`${logs.length} events from the last 14 days`} label="Audit log pages" />
        </>
    }
  </>;
}
