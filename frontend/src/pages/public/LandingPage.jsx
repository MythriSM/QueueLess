import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PublicNavbar from "../../components/layout/PublicNavbar";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import { useAuth } from "../../context/AuthContext";
import { publicService } from "../../services/publicService";
import { usePolling } from "../../services/usePolling";

export default function LandingPage() {
  const { isAuthenticated, user } = useAuth();
  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadServices = useCallback(async () => {
    try {
      const list = await publicService.getServices();
      setServices(list);
      setError("");
    } catch {
      setError("Live service queue status is currently unavailable.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  usePolling(loadServices, 10000, true);

  const totalWaiting = services.reduce(
    (sum, s) => sum + (s.today_queue?.waiting_count || 0),
    0
  );

  return (
    <div>
      <PublicNavbar />
      <main className="public-container stack-lg">
        <section className="hero-box">
          <div className="stack-md" style={{ maxInlineSize: "700px" }}>
            <span className="sidebar-badge" style={{ alignSelf: "flex-start" }}>
              Smart Queue Management
            </span>
            <h1
              style={{
                fontSize: "clamp(1.9rem, 4vw, 2.75rem)",
                lineHeight: 1.15,
                letterSpacing: "-0.03em",
              }}
            >
              Skip the physical line. Track your turn in real time.
            </h1>
            <p className="text-secondary" style={{ fontSize: "1.05rem" }}>
              QueueLess connects customers and service desks with instant digital
              tokens, accurate FIFO wait-time estimates, and live counter status.
            </p>
            <div className="row-wrap" style={{ marginBlockStart: "0.5rem" }}>
              {isAuthenticated && user ? (
                <Link
                  to={
                    user.role === "admin"
                      ? "/admin/dashboard"
                      : "/customer/dashboard"
                  }
                  className="btn btn-primary"
                >
                  Open {user.role === "admin" ? "Admin" : "Customer"} Dashboard
                </Link>
              ) : (
                <>
                  <Link to="/register" className="btn btn-primary">
                    Join a Queue Now
                  </Link>
                  <Link to="/login" className="btn btn-secondary">
                    Customer Sign In
                  </Link>
                  <Link to="/admin/login" className="btn btn-secondary">
                    Administrator Portal
                  </Link>
                </>
              )}
            </div>
          </div>
        </section>

        <section className="grid-kpis" aria-label="System highlights">
          <div className="stat-card">
            <span className="stat-label">Active Services</span>
            <span className="stat-value">{services.length}</span>
            <span className="stat-meta">Available for digital check-in</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Customers Waiting Now</span>
            <span className="stat-value">{totalWaiting}</span>
            <span className="stat-meta">Updated automatically every 10s</span>
          </div>
          <div className="stat-card">
            <span className="stat-label">Fair Queue Processing</span>
            <span className="stat-value">FIFO</span>
            <span className="stat-meta">Atomic token issuance per service</span>
          </div>
        </section>

        <section className="stack-md">
          <div className="page-header" style={{ marginBlockEnd: 0 }}>
            <div>
              <h2 className="page-title" style={{ fontSize: "1.3rem" }}>
                Live Service Queues Today
              </h2>
              <p className="page-subtitle">
                Check current waiting counts and estimated wait durations before arriving.
              </p>
            </div>
          </div>

          {loading ? (
            <LoadingSpinner label="Loading live service queues..." />
          ) : error ? (
            <div className="alert alert-error">{error}</div>
          ) : services.length === 0 ? (
            <div className="card">
              <p className="text-secondary">
                No active services are configured right now.
              </p>
            </div>
          ) : (
            <div className="grid-cards">
              {services.map((svc) => {
                const q = svc.today_queue || {};
                const accepting =
                  svc.is_accepting_tokens && (q.status || "open") === "open";
                return (
                  <article key={svc.id} className="card card-interactive stack-md">
                    <div className="card-header" style={{ marginBlockEnd: 0 }}>
                      <div>
                        <span
                          className="mono text-muted"
                          style={{ fontSize: "0.78rem", fontWeight: 700 }}
                        >
                          {svc.code}
                        </span>
                        <h3 className="card-title">{svc.name}</h3>
                      </div>
                      <StatusBadge
                        status={accepting ? q.status || "open" : "closed"}
                      />
                    </div>
                    <p className="text-secondary" style={{ fontSize: "0.9rem" }}>
                      {svc.description}
                    </p>
                    <div
                      className="row-wrap"
                      style={{
                        justifyContent: "space-between",
                        paddingBlockStart: "0.5rem",
                        borderBlockStart: "1px solid var(--border-subtle)",
                        fontSize: "0.875rem",
                      }}
                    >
                      <span>
                        Waiting: <strong>{q.waiting_count ?? 0}</strong>
                      </span>
                      <span>
                        Est. Wait: <strong>{q.estimated_wait_minutes ?? 0} min</strong>
                      </span>
                      <span>
                        Now Serving:{" "}
                        <strong className="mono">
                          {q.current_token_number || "—"}
                        </strong>
                      </span>
                    </div>
                    <div>
                      <Link
                        to={
                          isAuthenticated && user?.role === "customer"
                            ? `/customer/join-queue/${svc.id}`
                            : "/register"
                        }
                        className="btn btn-primary btn-sm"
                        style={{ inlineSize: "100%" }}
                      >
                        {accepting ? "Get Queue Token" : "View Details"}
                      </Link>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
      </main>
    </div>
  );
}
