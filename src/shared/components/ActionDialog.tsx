import ServingRoleIcon from "./ServingRoleIcon";
import ChapelIcon from "./ChapelIcon";
import { CalendarDays, X } from "lucide-react";
import "./ActionDialog.css";

export type ActionDialogState = {
  title: string;
  message: string;
  confirmLabel?: string;
  danger?: boolean;
  inputLabel?: string;
  requiredText?: string;
  summary?: {
    date: string;
    church: string;
    services: Array<{ name: string; role: string; startTime: string; endTime: string }>;
    explanation: string;
  };
};

type ActionDialogProps = {
  dialog: ActionDialogState;
  inputValue: string;
  onInputChange: (value: string) => void;
  onClose: (accepted: boolean) => void;
};

export default function ActionDialog({
  dialog,
  inputValue,
  onInputChange,
  onClose
}: ActionDialogProps) {
  return (
    <div className="modal-backdrop action-dialog-backdrop" role="presentation">
      <section
        className="modal-card action-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="action-dialog-title"
      >
        <div className="modal-head">
          <h2 id="action-dialog-title">{dialog.title}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close"
            onClick={() => onClose(false)}
          >
            <X size={20} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>
        {!dialog.summary&&<p className="subtle action-dialog-message">{dialog.message}</p>}
        {dialog.summary && (
          <section className="action-dialog-summary" aria-label="Replacement request summary">
            <div className="action-dialog-summary-head">
              <span>Your services</span>
              <span className="action-dialog-summary-count">{dialog.summary.services.length} {dialog.summary.services.length === 1 ? "service" : "services"}</span>
            </div>
            <div className="action-dialog-summary-meta">
              <div className="action-dialog-summary-meta-item">
                <span className="action-dialog-summary-icon" aria-hidden="true"><CalendarDays size={18} strokeWidth={1.8} /></span>
                <div><small>Date</small><strong>{dialog.summary.date}</strong></div>
              </div>
              <div className="action-dialog-summary-meta-item">
                <span className="action-dialog-summary-icon" aria-hidden="true"><ChapelIcon size={18} /></span>
                <div><small>Church</small><strong>{dialog.summary.church}</strong></div>
              </div>
            </div>
            <div className="action-dialog-summary-divider" />
            <div className="action-dialog-service-list">
              {dialog.summary.services.map((service, index) => (
                <div className="action-dialog-service-row" key={`${service.name}-${service.startTime}-${index}`}>
                  <div className="action-dialog-service-main">
                    <strong>{service.name}</strong>
                    </div>
                  <div className="action-dialog-service-metadata">
                    <span className="action-dialog-service-time">{service.startTime}–{service.endTime}</span>
                    <span className="action-dialog-role serving-role-label"><ServingRoleIcon role={service.role}/>{service.role}</span>
                  </div>
                </div>
              ))}
            </div>
            {dialog.summary.services.length > 1 && <p className="action-dialog-summary-footnote">All {dialog.summary.services.length} services will be included in this request.</p>}
          </section>
        )}
        {dialog.inputLabel && (
          <label className="action-dialog-input">
            {dialog.inputLabel}
            {dialog.summary && !dialog.requiredText ? (
              <textarea autoFocus rows={3} value={inputValue} placeholder={dialog.summary.explanation} onChange={event => onInputChange(event.target.value)} />
            ) : (
              <input autoFocus value={inputValue} onChange={event => onInputChange(event.target.value)} />
            )}
          </label>
        )}
        <div className="modal-actions">
          <button type="button" className="btn secondary" onClick={() => onClose(false)}>
            Cancel
          </button>
          <button
            type="button"
            className={`btn ${dialog.danger ? "danger" : "primary"}`}
            disabled={!!dialog.requiredText && inputValue !== dialog.requiredText}
            onClick={() => onClose(true)}
          >
            {dialog.confirmLabel ?? "Continue"}
          </button>
        </div>
      </section>
    </div>
  );
}
