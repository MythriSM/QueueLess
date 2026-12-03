import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatCard from "../../components/common/StatCard";
import StatusBadge from "../../components/common/StatusBadge";
import { getErrorMessage } from "../../services/api";
import { customerService } from "../../services/customerService";
import { usePolling } from "../../services/usePolling";

export default function CustomerDashboardPage() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadDashboard = useCallback(async () => {
    try {
      const res = await customerService.getDashboard();
      setData(res);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load dashboard."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  usePolling(loadDashboard, 5000, true);

  const activeTokens = data?.active_tokens || [];
  const primary = data?.primary_token || null;
  const services = data?.services || [];
  const activeQueues = data?.active_queues || [];
  const recentHistory = data?.recent_history || [];

  return (
    <AppShell title="Customer Dashboard">
      {loading ? (
        <LoadingSpinner label="Loading your queue dashboard..." />
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : (
        <div className="stack-lg">
          <section className="page-header" style={{ marginBlockEnd: 0 }}>
            <div>
              <h1 className="page-title">
                Welcome back, {data?.user?.full_name}
              </h1>
              <p className="page-subtitle">
                Monitor your active digital tokens, queue positions, and service availability.
              </p>
            </div>
            <div className="row-wrap">
              <Link to="/customer/join-queue" className="btn btn-primary">
                Join a Queue
              </Link>
              <Link to="/customer/services" className="btn btn-secondary">
                Browse Services
              </Link>
            </div>
          </section>

          <section className="grid-kpis">
            <StatCard
              label="Active Tokens"
              value={activeTokens.length}
              meta={primary ? `Primary: ${primary.token_number}` : "No active queue"}
              accentColor="var(--primary-600)"
            />
            <StatCard
              label="Current Position"
              value={
                primary
                  ? primary.queue_position === 0
                    ? "At Counter"
                    : `#${primary.queue_position}`
                  : "—"
              }
              meta={
                primary
                  ? `${primary.customers_ahead ?? 0} customers ahead`
                  : "Join a service queue"
              }
              accentColor="var(--teal-600)"
            />
            <StatCard
              label="Estimated Wait Time"
              value={
                primary ? `${primary.estimated_wait_minutes ?? 0} min` : "—"
              }
              meta={primary?.service?.name || "Auto-refreshes every 5s"}
              accentColor="var(--warning-600)"
            />
            <StatCard
              label="Open Queues Today"
              value={activeQueues.length}
              meta={`${services.length} total active services`}
            />
          </section>

          {primary ? (
            <section className="token-display stack-md">
              <div className="card-header" style={{ marginBlockEnd: 0 }}>
                <div>
                  <span className="text-muted" style={{ fontSize: "0.85rem", fontWeight: 600 }}>
                    YOUR ACTIVE DIGITAL TOKEN
                  </span>
                  <div className="row-wrap" style={{ marginBlockStart: "0.35rem" }}>
                    <span className="token-number-hero">{primary.token_number}</span>
                    <StatusBadge status={primary.status} />
                  </div>
                </div>
                <div className="row-wrap">
                  <Link
                    to={`/customer/tokens/${primary.id}`}
                    className="btn btn-primary btn-sm"
                  >
                    View Token Details
                  </Link>
                  <Link
                    to={`/customer/live-queue/${primary.queue_id}`}
                    className="btn btn-secondary btn-sm"
                  >
                    Track Live Queue
                  </Link>
                </div>
              </div>

              <div className="row-wrap" style={{ justifyContent: "space-between", fontSize: "0.95rem" }}>
                <span>
                  Service: <strong>{primary.service?.name}</strong>
                </span>
                <span>
                  Now Serving:{" "}
                  <strong className="mono">
                    {primary.current_serving_token_number || "Not called yet"}
                  </strong>
                </span>
                <span>
                  Customers Ahead: <strong>{primary.customers_ahead ?? 0}</strong>
                </span>
                <span>
                  Est. Wait: <strong>{primary.estimated_wait_minutes ?? 0} min</strong>
                </span>
              </div>
            </section>
          ) : (
            <EmptyState
              title="You are not in any queue right now"
              description="Explore available services and generate a digital token to save your spot without waiting physically."
              action={
                <Link to="/customer/join-queue" className="btn btn-primary">
                  Join a Service Queue
                </Link>
              }
            />
          )}

          {activeTokens.length > 1 && (
            <section className="card stack-sm">
              <h2 className="card-title">All Your Active Tokens</h2>
              <div className="table-wrap">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Token</th>
                      <th>Service</th>
                      <th>Status</th>
                      <th>Position</th>
                      <th>Est. Wait</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeTokens.map((tok) => (
                      <tr key={tok.id}>
                        <td className="mono">
                          <strong>{tok.token_number}</strong>
                        </td>
                        <td>{tok.service?.name}</td>
                        <td>
                          <StatusBadge status={tok.status} />
                        </td>
                        <td>
                          {tok.queue_position === 0
                            ? "At Counter"
                            : `#${tok.queue_position}`}
                        </td>
                        <td>{tok.estimated_wait_minutes} min</td>
                        <td>
                          <Link
                            to={`/customer/tokens/${tok.id}`}
                            className="btn btn-secondary btn-sm"
                          >
                            Open
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          <div className="grid-two">
            <section className="card stack-md">
              <div className="card-header" style={{ marginBlockEnd: 0 }}>
                <div>
                  <h2 className="card-title">Available Services</h2>
                  <p className="card-subtitle">Current queue lengths today</p>
                </div>
                <Link to="/customer/services" className="btn btn-secondary btn-sm">
                  View All
                </Link>
              </div>
              {services.length === 0 ? (
                <p className="text-muted">No services available.</p>
              ) : (
                <div className="stack-sm">
                  {services.slice(0, 4).map((svc) => {
                    const q = svc.today_queue || {};
                    return (
                      <div
                        key={svc.id}
                        className="row-wrap"
                        style={{
                          justifyContent: "space-between",
                          padding: "0.75rem",
                          border: "1px solid var(--border-subtle)",
                          borderRadius: "var(--radius-md)",
                        }}
                      >
                        <div>
                          <div style={{ fontWeight: 600 }}>{svc.name}</div>
                          <div className="text-muted" style={{ fontSize: "0.82rem" }}>
                            {q.waiting_count ?? 0} waiting · ~{q.estimated_wait_minutes ?? 0} min wait
                          </div>
                        </div>
                        <Link
                          to={`/customer/join-queue/${svc.id}`}
                          className="btn btn-primary btn-sm"
                        >
                          Join
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            <section className="card stack-md">
              <div className="card-header" style={{ marginBlockEnd: 0 }}>
                <div>
                  <h2 className="card-title">Recent Queue History</h2>
                  <p className="card-subtitle">Your latest completed or cancelled tokens</p>
                </div>
                <Link to="/customer/history" className="btn btn-secondary btn-sm">
                  Full History
                </Link>
              </div>
              {recentHistory.length === 0 ? (
                <p className="text-muted">
                  Your completed, skipped, or cancelled tokens will appear here.
                </p>
              ) : (
                <div className="stack-sm">
                  {recentHistory.map((tok) => (
                    <div
                      key={tok.id}
                      className="row-wrap"
                      style={{
                        justifyContent: "space-between",
                        padding: "0.75rem",
                        border: "1px solid var(--border-subtle)",
                        borderRadius: "var(--radius-md)",
                      }}
                    >
                      <div>
                        <div className="row-wrap" style={{ gap: "0.5rem" }}>
                          <strong className="mono">{tok.token_number}</strong>
                          <span className="text-secondary">{tok.service?.name}</span>
                        </div>
                        <div className="text-muted" style={{ fontSize: "0.8rem" }}>
                          {new Date(tok.joined_at).toLocaleString()}
                        </div>
                      </div>
                      <StatusBadge status={tok.status} />
                    </div>
                  ))}
                </div>
              )}
            </section>
          </div>
        </div>
      )}
    </AppShell>
  );
}
