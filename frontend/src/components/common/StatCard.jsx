export default function StatCard({ label, value, meta, accentColor }) {
  return (
    <div
      className="stat-card"
      style={
        accentColor
          ? { borderBlockStart: `3px solid ${accentColor}` }
          : undefined
      }
    >
      <span className="stat-label">{label}</span>
      <span className="stat-value">{value}</span>
      {meta && <span className="stat-meta">{meta}</span>}
    </div>
  );
}
