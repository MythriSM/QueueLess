import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";
import { customerService } from "../../services/customerService";
import { usePolling } from "../../services/usePolling";

export default function TokenDetailsPage() {
  const { tokenId } = useParams();
  const { notifySuccess, notifyError } = useToast();

  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [cancelling, setCancelling] = useState(false);

  const loadToken = useCallback(async () => {
    try {
      if (tokenId) {
        const detail = await customerService.getTokenDetail(tokenId);
        setToken(detail);
      } else {
        const active = await customerService.getTokens({ scope: "active" });
        if (active.length > 0) {
          setToken(active[0]);
        } else {
          const all = await customerService.getTokens();
          setToken(all[0] || null);
        }
      }
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load token details."));
    } finally {
      setLoading(false);
    }
  }, [tokenId]);

  useEffect(() => {
    loadToken();
  }, [loadToken]);

  const isActive =
    token && ["waiting", "called", "serving"].includes(token.status);
  usePolling(loadToken, 5000, Boolean(isActive));

  const handleCancelToken = async () => {
    if (!token) return;
    setCancelling(true);
    try {
      const res = await customerService.cancelToken(token.id);
      setToken(res.token);
      setConfirmOpen(false);
      notifySuccess("Your queue token has been cancelled.");
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to cancel token."));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <AppShell title="Digital Token Details">
      {loading ? (
        <LoadingSpinner label="Loading digital token..." />
      ) : error ? (
        <div className="alert alert-error">{error}</div>
      ) : !token ? (
        <EmptyState
          title="No queue tokens yet"
          description="Join an available service queue to receive your unique digital token."
          action={
            <Link to="/customer/join-queue" className="btn btn-primary">
              Join a Queue
            </Link>
          }
        />
      ) : (
        <div className="stack-lg" style={{ maxInlineSize: "840px" }}>
          <div className="page-header" style={{ marginBlockEnd: 0 }}>
            <div>
              <h1 className="page-title">Digital Queue Token</h1>
              <p className="page-subtitle">
                {isActive
                  ? "Live updates refresh automatically every 5 seconds."
                  : "Historical record for this queue token."}
              </p>
            </div>
            <div className="row-wrap">
              {token.queue_id && (
                <Link
                  to={`/customer/live-queue/${token.queue_id}`}
                  className="btn btn-secondary btn-sm"
                >
                  Open Live Queue Board
                </Link>
              )}
              <Link to="/customer/history" className="btn btn-secondary btn-sm">
                All Tokens
              </Link>
            </div>
          </div>

          <section className="token-display stack-md">
            <div className="row-wrap" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
              <div>
                <span className="text-muted" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                  TOKEN NUMBER
                </span>
                <div className="token-number-hero">{token.token_number}</div>
                <div className="mono text-muted" style={{ fontSize: "0.78rem", marginBlockStart: "0.35rem" }}>
                  ID: {token.token_uid}
                </div>
              </div>
              <StatusBadge status={token.status} />
            </div>

            {token.status === "called" && (
              <div className="alert alert-info" role="status">
                Your token has been <strong>called</strong>! Please proceed to the service counter now.
              </div>
            )}
            {token.status === "serving" && (
              <div className="alert alert-success" role="status">
                You are currently being <strong>served</strong> at the counter.
              </div>
            )}

            <div className="grid-kpis">
              <div className="stat-card">
                <span className="stat-label">Service</span>
                <span className="stat-value" style={{ fontSize: "1.15rem" }}>
                  {token.service?.name}
                </span>
                <span className="stat-meta">Code: {token.service?.code}</span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Queue Position</span>
                <span className="stat-value">
                  {token.queue_position === 0
                    ? "Now"
                    : token.queue_position ?? "—"}
                </span>
                <span className="stat-meta">
                  {token.customers_ahead !== null && token.customers_ahead !== undefined
                    ? `${token.customers_ahead} ahead of you`
                    : "Queue completed"}
                </span>
              </div>
              <div className="stat-card">
                <span className="stat-label">Estimated Wait</span>
                <span className="stat-value">
                  {token.estimated_wait_minutes ?? 0} min
                </span>
                <span className="stat-meta">
                  Now serving: {token.current_serving_token_number || "—"}
                </span>
              </div>
            </div>

            <div
              className="card stack-sm"
              style={{ background: "rgba(255, 255, 255, 0.85)" }}
            >
              <h2 className="card-title" style={{ fontSize: "1rem" }}>
                Token Timeline
              </h2>
              <div className="grid-two" style={{ fontSize: "0.9rem" }}>
                <div>
                  <span className="text-muted">Operating Date: </span>
                  <strong>{token.operating_date}</strong>
                </div>
                <div>
                  <span className="text-muted">Joined At: </span>
                  <strong>{new Date(token.joined_at).toLocaleString()}</strong>
                </div>
                <div>
                  <span className="text-muted">Called At: </span>
                  <strong>
                    {token.called_at
                      ? new Date(token.called_at).toLocaleString()
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-muted">Serving Started: </span>
                  <strong>
                    {token.serving_started_at
                      ? new Date(token.serving_started_at).toLocaleString()
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-muted">Completed At: </span>
                  <strong>
                    {token.completed_at
                      ? new Date(token.completed_at).toLocaleString()
                      : "—"}
                  </strong>
                </div>
                <div>
                  <span className="text-muted">Notes: </span>
                  <strong>{token.notes || "None"}</strong>
                </div>
              </div>
            </div>

            {token.can_cancel && (
              <div className="row-wrap">
                <button
                  type="button"
                  className="btn btn-outline-danger"
                  onClick={() => setConfirmOpen(true)}
                >
                  Cancel Queue Token
                </button>
              </div>
            )}
          </section>

          <ConfirmDialog
            open={confirmOpen}
            title="Cancel Queue Token?"
            message={`Are you sure you want to cancel token ${token.token_number}? Your spot in ${token.service?.name} will be released immediately.`}
            confirmLabel="Yes, Cancel Token"
            cancelLabel="Keep My Spot"
            busy={cancelling}
            onConfirm={handleCancelToken}
            onCancel={() => setConfirmOpen(false)}
          />
        </div>
      )}
    </AppShell>
  );
}
