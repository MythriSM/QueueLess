import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import BarChart from "../../components/charts/BarChart";
import DonutChart from "../../components/charts/DonutChart";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatCard from "../../components/common/StatCard";
import AppShell from "../../components/layout/AppShell";
import { getErrorMessage } from "../../services/api";
import { adminService } from "../../services/adminService";
import { usePolling } from "../../services/usePolling";

export default function AdminDashboardPage() {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSummary = useCallback(async () => {
    try {
      const data = await adminService.getDashboard();
      setSummary(data);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load admin dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  usePolling(loadSummary, 8000, true);

  const kpis = summary?.kpis || {};
  const serviceStats = summary?.service_stats || [];
  const recentLogs = summary?.recent_activity || [];

  return (
    <AppShell title="Admin Dashboard">
      {loading ? (
        <LoadingSpinner label="Loading operational overview..." />
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : (
        <div className="stack-lg">
          <div className="page-header" style={{ marginBlockEnd: 0 }}>
            <div>
              <h1 className="page-title">Operations Overview</h1>
              <p className="page-subtitle">
                Live operational metrics for {summary?.operating_date}.
              </p>
            </div>
            <div className="row-wrap">
              <Link to="/admin/queues" className="btn btn-primary">
                Manage Active Queues
              </Link>
              <Link to="/admin/services" className="btn btn-secondary">
                Manage Services
              </Link>
            </div>
          </div>

          <section className="grid-kpis">
            <StatCard
              label="Total Customers"
              value={kpis.total_customers ?? 0}
              meta="Registered customer accounts"
              accentColor="var(--primary-600)"
            />
            <StatCard
              label="Total Active Queues"
              value={kpis.total_active_queues ?? 0}
              meta={`${kpis.total_services ?? 0} active services`}
              accentColor="var(--teal-600)"
            />
            <StatCard
              label="Currently Waiting"
              value={kpis.waiting_customers ?? 0}
              meta="Across today's queues"
              accentColor="var(--warning-600)"
            />
            <StatCard
              label="Being Served / Called"
              value={kpis.serving_customers ?? 0}
              meta="Active counter sessions"
              accentColor="var(--success-600)"
            />
            <StatCard
              label="Completed Tokens"
              value={kpis.completed_tokens ?? 0}
              meta={`${kpis.completed_today ?? 0} completed today`}
            />
            <StatCard
              label="Average Waiting Time"
              value={`${kpis.average_wait_minutes ?? 0} min`}
              meta="Calculated from queue timestamps"
            />
          </section>

          <div className="grid-two">
            <section className="card stack-md">
              <div className="card-header" style={{ marginBlockEnd: 0 }}>
                <div>
                  <h2 className="card-title">Today&apos;s Queue Load by Service</h2>
                  <p className="card-subtitle">Waiting vs. completed tokens</p>
                </div>
              </div>
              <BarChart
                data={serviceStats}
                labelKey="service_code"
                series={[
                  { key: "waiting", name: "Waiting", color: "#f59e0b" },
                  { key: "serving", name: "Active", color: "#16a34a" },
                  { key: "completed", name: "Completed", color: "#2563eb" },
                ]}
              />
            </section>

            <section className="card stack-md">
              <div className="card-header" style={{ marginBlockEnd: 0 }}>
                <div>
                  <h2 className="card-title">Token Status Distribution</h2>
                  <p className="card-subtitle">All recorded tokens by status</p>
                </div>
              </div>
              <DonutChart breakdown={summary?.status_breakdown || {}} />
            </section>
          </div>

          <section className="card stack-md">
            <div className="card-header" style={{ marginBlockEnd: 0 }}>
              <div>
                <h2 className="card-title">Recent Administrator Activity</h2>
                <p className="card-subtitle">Latest queue and service operations</p>
              </div>
              <Link to="/admin/analytics" className="btn btn-secondary btn-sm">
                View Full Analytics
              </Link>
            </div>
            {recentLogs.length === 0 ? (
              <p className="text-muted">No administrator actions logged yet.</p>
            ) : (
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Time</th>
                      <th>Admin</th>
                      <th>Action</th>
                      <th>Details</th>
                    </tr>
                  </thead>
                  <tbody>
                    {recentLogs.map((log) => (
                      <tr key={log.id}>
                        <td>{new Date(log.created_at).toLocaleString()}</td>
                        <td>{log.admin_name || `#${log.admin_id}`}</td>
                        <td className="mono">{log.action}</td>
                        <td>{log.details}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </AppShell>
  );
}
