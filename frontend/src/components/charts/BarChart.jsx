export default function BarChart({
  data = [],
  labelKey = "label",
  series = [{ key: "value", name: "Count", color: "#2563eb" }],
  height = 220,
}) {
  if (!data.length) {
    return (
      <p className="text-muted" style={{ padding: "1.5rem 0", textAlign: "center" }}>
        No chart data available yet.
      </p>
    );
  }

  const maxVal = Math.max(
    1,
    ...data.flatMap((row) => series.map((s) => Number(row[s.key]) || 0))
  );

  return (
    <div className="stack-sm">
      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${data.length}, minmax(38px, 1fr))`,
          gap: "0.75rem",
          alignItems: "end",
          blockSize: `${height}px`,
          paddingBlockStart: "1rem",
          borderBlockEnd: "1px solid var(--border-subtle)",
        }}
      >
        {data.map((row, idx) => (
          <div
            key={row[labelKey] || idx}
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              justifyContent: "flex-end",
              blockSize: "100%",
              gap: "0.35rem",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "flex-end",
                justifyContent: "center",
                gap: "4px",
                blockSize: "100%",
                inlineSize: "100%",
              }}
            >
              {series.map((s) => {
                const val = Number(row[s.key]) || 0;
                const pct = Math.max(val > 0 ? 6 : 0, Math.round((val / maxVal) * 100));
                return (
                  <div
                    key={s.key}
                    title={`${row[labelKey]} — ${s.name}: ${val}`}
                    style={{
                      flex: "1 1 0",
                      maxInlineSize: "24px",
                      blockSize: `${pct}%`,
                      background: s.color,
                      borderRadius: "4px 4px 0 0",
                      transition: "height 200ms ease",
                    }}
                  />
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: `repeat(${data.length}, minmax(38px, 1fr))`,
          gap: "0.75rem",
          textAlign: "center",
        }}
      >
        {data.map((row, idx) => (
          <span
            key={row[labelKey] || idx}
            className="text-muted"
            style={{
              fontSize: "0.75rem",
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
            title={String(row[labelKey])}
          >
            {row[labelKey]}
          </span>
        ))}
      </div>

      <div className="row-wrap" style={{ marginBlockStart: "0.5rem" }}>
        {series.map((s) => (
          <span
            key={s.key}
            className="row-wrap"
            style={{ gap: "0.35rem", fontSize: "0.8rem", color: "var(--text-secondary)" }}
          >
            <span
              style={{
                inlineSize: "10px",
                blockSize: "10px",
                borderRadius: "2px",
                background: s.color,
                display: "inline-block",
              }}
            />
            {s.name}
          </span>
        ))}
      </div>
    </div>
  );
}
