const LABELS = {
  waiting: "Waiting",
  called: "Called",
  serving: "Serving",
  completed: "Completed",
  skipped: "Skipped",
  cancelled: "Cancelled",
  open: "Open",
  paused: "Paused",
  closed: "Closed",
};

export default function StatusBadge({ status }) {
  const normalized = (status || "").toLowerCase();
  const label = LABELS[normalized] || status || "Unknown";
  return <span className={`badge badge-${normalized}`}>{label}</span>;
}
