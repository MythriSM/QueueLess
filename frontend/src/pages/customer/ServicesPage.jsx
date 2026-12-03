import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import { getErrorMessage } from "../../services/api";
import { customerService } from "../../services/customerService";
import { usePolling } from "../../services/usePolling";

export default function ServicesPage() {
  const [services, setServices] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadServices = useCallback(async () => {
    try {
      const list = await customerService.getServices();
      setServices(list);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load services."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  usePolling(loadServices, 8000, true);

  const filtered = services.filter((svc) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      svc.name.toLowerCase().includes(q) ||
      svc.code.toLowerCase().includes(q) ||
      svc.description.toLowerCase().includes(q)
    );
  });

  return (
    <AppShell title="Available Services">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Browse Services</h1>
            <p className="page-subtitle">
              Check live queue status and join a service queue digitally.
            </p>
          </div>
          <search>
            <label htmlFor="service-search" className="visually-hidden">
              Search services
            </label>
            <input
              id="service-search"
              type="search"
              className="input"
              placeholder="Search services..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              style={{ minInlineSize: "240px" }}
            />
          </search>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading available services..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : filtered.length === 0 ? (
          <EmptyState
            title="No matching services"
            description="Try a different search keyword or check back later."
          />
        ) : (
          <div className="grid-cards">
            {filtered.map((svc) => {
              const q = svc.today_queue || {};
              const queueStatus = q.status || "open";
              const canJoin = svc.is_accepting_tokens && queueStatus === "open";
              const existingTokenId = svc.customer_active_token_id;

              return (
                <article key={svc.id} className="card card-interactive stack-md">
                  <div className="card-header" style={{ marginBlockEnd: 0 }}>
                    <div>
                      <span
                        className="mono text-muted"
                        style={{ fontSize: "0.78rem", fontWeight: 700 }}
                      >
                        CODE: {svc.code}
                      </span>
                      <h2 className="card-title">{svc.name}</h2>
                    </div>
                    <StatusBadge status={svc.is_accepting_tokens ? queueStatus : "closed"} />
                  </div>

                  <p className="text-secondary" style={{ fontSize: "0.9rem" }}>
                    {svc.description}
                  </p>

                  <div
                    className="stack-sm"
                    style={{
                      padding: "0.75rem",
                      background: "var(--bg-muted)",
                      borderRadius: "var(--radius-md)",
                      fontSize: "0.875rem",
                    }}
                  >
                    <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                      <span className="text-secondary">Waiting in line</span>
                      <strong>{q.waiting_count ?? 0}</strong>
                    </div>
                    <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                      <span className="text-secondary">Avg service duration</span>
                      <strong>{svc.average_service_minutes} min / customer</strong>
                    </div>
                    <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                      <span className="text-secondary">Estimated wait</span>
                      <strong>{q.estimated_wait_minutes ?? 0} min</strong>
                    </div>
                    <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                      <span className="text-secondary">Now serving</span>
                      <strong className="mono">{q.current_token_number || "—"}</strong>
                    </div>
                  </div>

                  <div className="row-wrap">
                    {existingTokenId ? (
                      <Link
                        to={`/customer/tokens/${existingTokenId}`}
                        className="btn btn-teal btn-sm"
                        style={{ flex: 1 }}
                      >
                        View My Active Token
                      </Link>
                    ) : canJoin ? (
                      <Link
                        to={`/customer/join-queue/${svc.id}`}
                        className="btn btn-primary btn-sm"
                        style={{ flex: 1 }}
                      >
                        Join Queue
                      </Link>
                    ) : (
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        style={{ flex: 1 }}
                        disabled
                      >
                        Queue Unavailable
                      </button>
                    )}

                    {q.id && (
                      <Link
                        to={`/customer/live-queue/${q.id}`}
                        className="btn btn-secondary btn-sm"
                      >
                        Live Status
                      </Link>
                    )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </AppShell>
  );
}
