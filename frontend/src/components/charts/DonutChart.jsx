const STATUS_COLORS = {
  waiting: "#f59e0b",
  called: "#0284c7",
  serving: "#16a34a",
  completed: "#64748b",
  skipped: "#ea580c",
  cancelled: "#dc2626",
};

export default function DonutChart({ breakdown = {} }) {
  const entries = Object.entries(breakdown).filter(([, v]) => v > 0);
  const total = entries.reduce((acc, [, v]) => acc + v, 0);

  if (total === 0) {
    return (
      <p className="text-muted" style={{ padding: "1.5rem 0", textAlign: "center" }}>
        No token activity recorded yet.
      </p>
    );
  }

  const radius = 56;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;

  return (
    <div
      className="row-wrap"
      style={{ justifyContent: "space-around", alignItems: "center", gap: "1.5rem" }}
    >
      <svg
        width="160"
        height="160"
        viewBox="0 0 160 160"
        role="img"
        aria-label={`Token status distribution across ${total} tokens`}
      >
        <circle
          cx="80"
          cy="80"
          r={radius}
          fill="none"
          stroke="#e2e8f0"
          strokeWidth="20"
        />
        {entries.map(([status, count]) => {
          const dash = (count / total) * circumference;
          const seg = (
            <circle
              key={status}
              cx="80"
              cy="80"
              r={radius}
              fill="none"
              stroke={STATUS_COLORS[status] || "#2563eb"}
              strokeWidth="20"
              strokeDasharray={`${dash} ${circumference - dash}`}
              strokeDashoffset={-offset}
              transform="rotate(-90 80 80)"
            />
          );
          offset += dash;
          return seg;
        })}
        <text
          x="80"
          y="76"
          textAnchor="middle"
          fontSize="22"
          fontWeight="700"
          fill="#0f172a"
        >
          {total}
        </text>
        <text
          x="80"
          y="96"
          textAnchor="middle"
          fontSize="11"
          fill="#64748b"
        >
          Total Tokens
        </text>
      </svg>

      <div className="stack-sm" style={{ minInlineSize: "150px" }}>
        {entries.map(([status, count]) => (
          <div
            key={status}
            className="row-wrap"
            style={{ justifyContent: "space-between", fontSize: "0.875rem" }}
          >
            <span className="row-wrap" style={{ gap: "0.45rem" }}>
              <span
                style={{
                  inlineSize: "10px",
                  blockSize: "10px",
                  borderRadius: "50%",
                  background: STATUS_COLORS[status] || "#2563eb",
                  display: "inline-block",
                }}
              />
              <span style={{ textTransform: "capitalize" }}>{status}</span>
            </span>
            <strong>{count}</strong>
          </div>
        ))}
      </div>
    </div>
  );
}
