import { useEffect, useMemo, useState } from "react";
import type { Dispatch, SetStateAction } from "react";
import type { Location, ScheduleView, ServiceTemplate } from "../../../types";
import type { MonthlySpecialServiceInput } from "../services/monthlyScheduleGeneration";

type Props = {
  month: string;
  locations: Location[];
  selectedLocationIds: string[];
  templates: ServiceTemplate[];
  existingSchedules: ScheduleView[];
  services: MonthlySpecialServiceInput[];
  setServices: Dispatch<SetStateAction<MonthlySpecialServiceInput[]>>;
  disabled?: boolean;
};

function lastDateOfMonth(month: string): string {
  const match = /^(\d{4})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) return "";
  const lastDay = new Date(Number(match[1]), Number(match[2]), 0).getDate();
  return month + "-" + String(lastDay).padStart(2, "0");
}

function defaultDateOfMonth(month: string): string {
  const lastDate = lastDateOfMonth(month);
  if (!lastDate) return "";
  const lastDay = Number(lastDate.slice(-2));
  return month + "-" + String(Math.min(25, lastDay)).padStart(2, "0");
}

export default function MonthlySpecialServiceComposer({
  month,
  locations,
  selectedLocationIds,
  templates,
  existingSchedules,
  services,
  setServices,
  disabled = false,
}: Props) {
  const [mode, setMode] = useState<"single" | "lineup">("single");
  const [serviceDay, setServiceDay] = useState(0);
  const [serviceDate, setServiceDate] = useState(() => defaultDateOfMonth(month));
  const [locationId, setLocationId] = useState("");
  const [serviceName, setServiceName] = useState("");
  const [startTime, setStartTime] = useState("10:00");
  const [endTime, setEndTime] = useState("12:00");
  const [error, setError] = useState("");

  useEffect(() => {
    setServiceDate((current) => current.startsWith(month + "-") ? current : defaultDateOfMonth(month));
    setServices((current) => current.filter((service) => service.service_date.startsWith(month + "-")));
  }, [month, setServices]);

  useEffect(() => {
    if (!selectedLocationIds.length) {
      setLocationId("");
      setServices([]);
      return;
    }
    if (!selectedLocationIds.includes(locationId)) setLocationId(selectedLocationIds[0]);
    setServices((current) => current.filter((service) => selectedLocationIds.includes(service.location_id)));
  }, [selectedLocationIds, locationId, setServices]);

  const serviceDateMax = useMemo(() => lastDateOfMonth(month), [month]);
  const lineupTemplates = useMemo(() => templates
    .filter((template) =>
      template.location_id === locationId &&
      template.active &&
      template.day_of_week === serviceDay
    )
    .slice()
    .sort((first, second) =>
      first.start_time.localeCompare(second.start_time) ||
      first.service_name.localeCompare(second.service_name)
    ), [templates, locationId, serviceDay]);

  const addSpecialService = () => {
    const normalizedName = serviceName.trim();
    if (!normalizedName || !locationId || !serviceDate.startsWith(month + "-")) {
      setError("Enter a service name, church and a date within the planning month.");
      return;
    }

    let additions: MonthlySpecialServiceInput[];
    if (mode === "lineup") {
      if (!lineupTemplates.length) {
        setError("There are no active templates for the selected church and service day.");
        return;
      }
      additions = lineupTemplates.map((template) => ({
        service_date: serviceDate,
        location_id: locationId,
        service_name: normalizedName + " - " + template.service_name,
        start_time: template.start_time.slice(0, 5),
        end_time: template.end_time.slice(0, 5),
      }));
    } else {
      if (!startTime || !endTime || startTime >= endTime) {
        setError("The service end time must be later than its start time.");
        return;
      }
      additions = [{
        service_date: serviceDate,
        location_id: locationId,
        service_name: normalizedName,
        start_time: startTime,
        end_time: endTime,
      }];
    }

    const existingKeys = new Set([
      ...services.map((service) =>
        [service.service_date, service.location_id, service.service_name.trim()].join("|")
      ),
      ...existingSchedules.map((schedule) =>
        [schedule.service_date, schedule.location_id, schedule.service_name.trim()].join("|")
      ),
    ]);
    const additionKeys = additions.map((service) =>
      [service.service_date, service.location_id, service.service_name.trim()].join("|")
    );
    if (
      new Set(additionKeys).size !== additionKeys.length ||
      additionKeys.some((key) => existingKeys.has(key))
    ) {
      setError("A service with the same name already exists on that date at this church. No services were added.");
      return;
    }

    setServices((current) => [...current, ...additions].sort((first, second) =>
      first.service_date.localeCompare(second.service_date) ||
      first.location_id.localeCompare(second.location_id) ||
      first.start_time.localeCompare(second.start_time)
    ));
    setServiceName("");
    setError("");
  };

  return (
    <section className="monthly-smart-special-service" aria-labelledby="monthly-smart-special-heading">
      <div className="monthly-smart-special-heading">
        <div>
          <b id="monthly-smart-special-heading">Add special / one-off service</b>
          <p>Add an extra service directly to this monthly plan. It will be included in the preview and saved as a draft when you apply the reviewed plan.</p>
        </div>
        <span>Special service</span>
      </div>

      <div className="monthly-smart-special-mode" role="group" aria-label="Special service creation mode">
        <button type="button" className={mode === "single" ? "selected" : ""} aria-pressed={mode === "single"} onClick={() => { setMode("single"); setError(""); }}>
          Single service
        </button>
        <button type="button" className={mode === "lineup" ? "selected" : ""} aria-pressed={mode === "lineup"} onClick={() => { setMode("lineup"); setError(""); }}>
          Generate full church lineup
        </button>
      </div>

      <div className={"monthly-smart-special-fields" + (mode === "lineup" ? " is-lineup" : "")}>
        <label>
          <span>Service date</span>
          <input type="date" value={serviceDate} min={month + "-01"} max={serviceDateMax} disabled={disabled} onChange={(event) => setServiceDate(event.target.value)}/>
        </label>
        <label>
          <span>Church</span>
          <select value={locationId} disabled={disabled || !selectedLocationIds.length} onChange={(event) => setLocationId(event.target.value)}>
            <option value="">Choose church</option>
            {locations.filter((location) => selectedLocationIds.includes(location.id)).map((location) =>
              <option key={location.id} value={location.id}>{location.name}</option>
            )}
          </select>
        </label>

        {mode === "lineup" ? (
          <>
            <label>
              <span>Copy service lineup</span>
              <select value={serviceDay} disabled={disabled} onChange={(event) => setServiceDay(Number(event.target.value))}>
                <option value={0}>Sunday lineup</option>
                <option value={6}>Saturday lineup</option>
              </select>
            </label>
            <label className="monthly-smart-special-name">
              <span>Special service name prefix</span>
              <input value={serviceName} disabled={disabled} onChange={(event) => setServiceName(event.target.value)} placeholder="e.g. Christmas Service"/>
            </label>
            <div className="monthly-smart-special-lineup-summary">
              <b>{lineupTemplates.length} services will be added</b>
              <small>{lineupTemplates.map((template) => template.service_name).join(" · ") || "No active service lineup for this church"}</small>
            </div>
            <button type="button" className="btn secondary" disabled={disabled || !lineupTemplates.length} onClick={addSpecialService}>
              Add {lineupTemplates.length} services
            </button>
          </>
        ) : (
          <>
            <label className="monthly-smart-special-name">
              <span>Service name</span>
              <input value={serviceName} disabled={disabled} onChange={(event) => setServiceName(event.target.value)} placeholder="e.g. Christmas Service"/>
            </label>
            <label>
              <span>Starts</span>
              <input type="time" value={startTime} disabled={disabled} onChange={(event) => setStartTime(event.target.value)}/>
            </label>
            <label>
              <span>Ends</span>
              <input type="time" value={endTime} disabled={disabled} onChange={(event) => setEndTime(event.target.value)}/>
            </label>
            <button type="button" className="btn secondary" disabled={disabled} onClick={addSpecialService}>Add service</button>
          </>
        )}
      </div>

      {error && <p className="monthly-smart-alert is-blocking" role="alert">{error}</p>}

      {services.length > 0 && (
        <div className="monthly-smart-special-list" aria-label="Special services added to this plan">
          {services.map((service, index) => (
            <div className="monthly-smart-special-chip" key={service.service_date + "|" + service.location_id + "|" + service.service_name}>
              <span><b>{service.service_date}</b> · {locations.find((location) => location.id === service.location_id)?.name ?? "Unknown church"} · {service.service_name} · {service.start_time}–{service.end_time}</span>
              <button type="button" disabled={disabled} aria-label={"Remove " + service.service_name} onClick={() => setServices((current) => current.filter((_, currentIndex) => currentIndex !== index))}>Remove</button>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
