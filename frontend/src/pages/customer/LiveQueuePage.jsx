import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import { getErrorMessage } from "../../services/api";
import { customerService } from "../../services/customerService";
import { usePolling } from "../../services/usePolling";

export default function LiveQueuePage() {
  const { queueId } = useParams();
  const [services, setServices] = useState([]);
  const [selectedQueueId, setSelectedQueueId] = useState(queueId || "");
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadSnapshot = useCallback(async (qId) => {
    if (!qId) {
      setLoading(false);
      return;
    }
    try {
      const data = await customerService.getLiveQueue(qId);
      setSnapshot(data);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load live queue status."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let mounted = true;
    async function init() {
      try {
        const list = await customerService.getServices();
        if (!mounted) return;
        setServices(list);
        const withQueue = list.filter((s) => s.today_queue?.id);
        const initialId =
          queueId || (withQueue[0]?.today_queue?.id ? String(withQueue[0].today_queue.id) : "");
        setSelectedQueueId(initialId);
        if (initialId) {
          await loadSnapshot(initialId);
        } else {
          setLoading(false);
        }
      } catch (err) {
        if (mounted) {
          setError(getErrorMessage(err, "Unable to load queues."));
          setLoading(false);
        }
      }
    }
    init();
    return () => {
      mounted = false;
    };
  }, [queueId, loadSnapshot]);

  const pollCurrent = useCallback(() => {
    if (selectedQueueId) {
      loadSnapshot(selectedQueueId);
    }
  }, [selectedQueueId, loadSnapshot]);

  usePolling(pollCurrent, 5000, Boolean(selectedQueueId));

  const handleQueueChange = (e) => {
    const nextId = e.target.value;
    setSelectedQueueId(nextId);
    setLoading(true);
    loadSnapshot(nextId);
  };

  const queuesWithIds = services.filter((s) => s.today_queue?.id);

  return (
    <AppShell title="Live Queue Tracking">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Live Queue Board</h1>
            <p className="page-subtitle">
              Real-time counter display updating every 5 seconds.
            </p>
          </div>
          {queuesWithIds.length > 0 && (
            <div className="row-wrap">
              <label htmlFor="live-queue-select" className="text-secondary" style={{ fontSize: "0.9rem" }}>
                Queue:
              </label>
              <select
                id="live-queue-select"
                className="select"
                value={selectedQueueId}
                onChange={handleQueueChange}
                style={{ inlineSize: "auto", minInlineSize: "230px" }}
              >
                {queuesWithIds.map((svc) => (
                  <option key={svc.today_queue.id} value={svc.today_queue.id}>
                    {svc.name} ({svc.code})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {loading ? (
          <LoadingSpinner label="Loading live queue status..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : !snapshot ? (
          <EmptyState
            title="No active queue started today"
            description="Browse services and join a queue to activate today's live board."
            action={
              <Link to="/customer/services" className="btn btn-primary">
                Browse Services
              </Link>
            }
          />
        ) : (
          <div className="stack-lg">
            <section className="grid-kpis">
              <div className="stat-card" style={{ borderBlockStart: "3px solid var(--teal-600)" }}>
                <span className="stat-label">Now Serving / Called</span>
                <span className="stat-value mono">
                  {snapshot.current_token?.token_number || "—"}
                </span>
                <span className="stat-meta">
                  {snapshot.current_token ? (
                    <StatusBadge status={snapshot.current_token.status} />
                  ) : (
                    "Counter ready"
                  )}
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Queue Status</span>
                <span className="stat-value" style={{ fontSize: "1.3rem" }}>
                  <StatusBadge status={snapshot.queue?.status} />
                </span>
                <span className="stat-meta">{snapshot.service?.name}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Customers Waiting</span>
                <span className="stat-value">{snapshot.counts?.waiting ?? 0}</span>
                <span className="stat-meta">
                  Completed today: {snapshot.counts?.completed ?? 0}
                </span>
              </div>
            </section>

            {snapshot.customer_token && (
              <div className="token-display row-wrap" style={{ justifyContent: "space-between" }}>
                <div>
                  <div className="text-muted" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                    YOUR TOKEN IN THIS QUEUE
                  </div>
                  <div className="row-wrap" style={{ marginBlockStart: "0.25rem" }}>
                    <span className="token-number-hero" style={{ fontSize: "2rem" }}>
                      {snapshot.customer_token.token_number}
                    </span>
                    <StatusBadge status={snapshot.customer_token.status} />
                  </div>
                  <p className="text-secondary" style={{ fontSize: "0.9rem", marginBlockStart: "0.35rem" }}>
                    Position:{" "}
                    <strong>
                      {snapshot.customer_token.queue_position === 0
                        ? "At Counter"
                        : `#${snapshot.customer_token.queue_position}`}
                    </strong>{" "}
                    · Customers ahead:{" "}
                    <strong>{snapshot.customer_token.customers_ahead ?? 0}</strong> ·
                    Est. wait:{" "}
                    <strong>{snapshot.customer_token.estimated_wait_minutes ?? 0} min</strong>
                  </p>
                </div>
                <Link
                  to={`/customer/tokens/${snapshot.customer_token.id}`}
                  className="btn btn-primary btn-sm"
                >
                  Manage My Token
                </Link>
              </div>
            )}

            <section className="card stack-md">
              <div className="card-header" style={{ marginBlockEnd: 0 }}>
                <div>
                  <h2 className="card-title">Waiting Line (FIFO Order)</h2>
                  <p className="card-subtitle">
                    Estimated wait times recalculate automatically as tokens advance.
                  </p>
                </div>
              </div>

              {snapshot.waiting_tokens.length === 0 ? (
                <p className="text-muted">No customers currently waiting in this queue.</p>
              ) : (
                <div className="table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Position</th>
                        <th>Token Number</th>
                        <th>Status</th>
                        <th>Est. Wait</th>
                        <th>Joined At</th>
                      </tr>
                    </thead>
                    <tbody>
                      {snapshot.waiting_tokens.map((tok) => {
                        const isMine =
                          snapshot.customer_token?.id === tok.id;
                        return (
                          <tr
                            key={tok.id}
                            style={
                              isMine
                                ? { background: "var(--primary-50)", fontWeight: 600 }
                                : undefined
                            }
                          >
                            <td>#{tok.position}</td>
                            <td className="mono">
                              {tok.token_number} {isMine ? "(You)" : ""}
                            </td>
                            <td>
                              <StatusBadge status={tok.status} />
                            </td>
                            <td>{tok.estimated_wait_minutes} min</td>
                            <td>{new Date(tok.joined_at).toLocaleTimeString()}</td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}
      </div>
    </AppShell>
  );
}
