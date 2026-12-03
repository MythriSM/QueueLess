import { useCallback, useEffect, useState } from "react";
import BarChart from "../../components/charts/BarChart";
import DonutChart from "../../components/charts/DonutChart";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";
import AppShell from "../../components/layout/AppShell";
import { getErrorMessage } from "../../services/api";
import { adminService } from "../../services/adminService";

export default function QueueAnalyticsPage() {
  const [days, setDays] = useState(7);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadAnalytics = useCallback(async (selectedDays) => {
    setLoading(true);
    try {
      const data = await adminService.getAnalytics(selectedDays);
      setAnalytics(data);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load queue analytics."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics(days);
  }, [days, loadAnalytics]);

  const dailyData = (analytics?.daily_trend || []).map((row) => ({
    ...row,
    shortDate: row.date.slice(5),
  }));

  const servicePerf = analytics?.service_performance || [];
  const totalCompleted = servicePerf.reduce(
    (sum, s) => sum + s.completed_tokens,
    0
  );
  const overallRate =
    analytics?.total_tokens > 0
      ? Math.round((totalCompleted / analytics.total_tokens) * 100)
      : 0;

  return (
    <AppShell title="Queue Analytics">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Queue Analytics & Performance</h1>
            <p className="page-subtitle">
              Track throughput, wait times, and completion rates across services.
            </p>
          </div>
          <div className="row-wrap">
            <label htmlFor="analytics-range" className="text-secondary" style={{ fontSize: "0.9rem" }}>
              Window:
            </label>
            <select
              id="analytics-range"
              className="select"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
              style={{ inlineSize: "auto", minInlineSize: "150px" }}
            >
              <option value={7}>Last 7 Days</option>
              <option value={14}>Last 14 Days</option>
              <option value={30}>Last 30 Days</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Calculating queue analytics..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : (
          <div className="stack-lg">
            <section className="grid-kpis">
              <StatCard
                label="Total Tokens in Window"
                value={analytics?.total_tokens ?? 0}
                meta={`${analytics?.range?.start_date} to ${analytics?.range?.end_date}`}
                accentColor="var(--primary-600)"
              />
              <StatCard
                label="Completed Tokens"
                value={totalCompleted}
                meta={`${overallRate}% completion rate`}
                accentColor="var(--teal-600)"
              />
              <StatCard
                label="Average Wait Time"
                value={`${analytics?.avg_wait_minutes ?? 0} min`}
                meta="From join to service start"
                accentColor="var(--warning-600)"
              />
            </section>

            <div className="grid-two">
              <section className="card stack-md">
                <div className="card-header" style={{ marginBlockEnd: 0 }}>
                  <div>
                    <h2 className="card-title">Daily Token Throughput</h2>
                    <p className="card-subtitle">Completed vs. cancelled/skipped</p>
                  </div>
                </div>
                <BarChart
                  data={dailyData}
                  labelKey="shortDate"
                  series={[
                    { key: "completed", name: "Completed", color: "#2563eb" },
                    { key: "active", name: "Active", color: "#16a34a" },
                    { key: "cancelled", name: "Cancelled", color: "#dc2626" },
                  ]}
                />
              </section>

              <section className="card stack-md">
                <div className="card-header" style={{ marginBlockEnd: 0 }}>
                  <div>
                    <h2 className="card-title">Status Breakdown</h2>
                    <p className="card-subtitle">Distribution in selected window</p>
                  </div>
                </div>
                <DonutChart breakdown={analytics?.status_totals || {}} />
              </section>
            </div>

            <section className="card stack-md">
              <h2 className="card-title">Service Performance Breakdown</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Service</th>
                      <th>Status</th>
                      <th>Total Tokens</th>
                      <th>Completed</th>
                      <th>Skipped</th>
                      <th>Cancelled</th>
                      <th>Completion Rate</th>
                      <th>Avg Wait</th>
                      <th>Avg Serve</th>
                    </tr>
                  </thead>
                  <tbody>
                    {servicePerf.map((row) => (
                      <tr key={row.service_id}>
                        <td>
                          <strong>{row.service_name}</strong>{" "}
                          <span className="mono text-muted">({row.service_code})</span>
                        </td>
                        <td>
                          <StatusBadge status={row.is_active ? "open" : "closed"} />
                        </td>
                        <td>{row.total_tokens}</td>
                        <td>{row.completed_tokens}</td>
                        <td>{row.skipped_tokens}</td>
                        <td>{row.cancelled_tokens}</td>
                        <td>{row.completion_rate}%</td>
                        <td>{row.avg_wait_minutes} min</td>
                        <td>{row.avg_serve_minutes} min</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
