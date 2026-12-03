import { useCallback, useEffect, useState } from "react";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import AppShell from "../../components/layout/AppShell";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";
import { adminService } from "../../services/adminService";
import { usePolling } from "../../services/usePolling";

export default function QueueManagementPage() {
  const { notifySuccess, notifyError } = useToast();

  const [queues, setQueues] = useState([]);
  const [selectedQueueId, setSelectedQueueId] = useState(null);
  const [operatingDate, setOperatingDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busyAction, setBusyAction] = useState(false);

  const [confirmAction, setConfirmAction] = useState(null);

  const loadQueues = useCallback(async () => {
    try {
      const data = await adminService.getQueues();
      const list = data.queues || [];
      setQueues(list);
      setOperatingDate(data.operating_date || "");
      setSelectedQueueId((prev) => {
        if (prev && list.some((q) => q.queue.id === prev)) return prev;
        return list[0]?.queue?.id ?? null;
      });
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load queues."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQueues();
  }, [loadQueues]);

  usePolling(loadQueues, 5000, true);

  const selected =
    queues.find((item) => item.queue.id === selectedQueueId) || queues[0] || null;

  const runQueueAction = async (fn, successFallback) => {
    setBusyAction(true);
    try {
      const res = await fn();
      notifySuccess(res.message || successFallback);
      await loadQueues();
    } catch (err) {
      notifyError(getErrorMessage(err, "Queue operation failed."));
    } finally {
      setBusyAction(false);
    }
  };

  const handleConfirm = async () => {
    if (!confirmAction) return;
    await runQueueAction(confirmAction.run, confirmAction.successMsg);
    setConfirmAction(null);
  };

  const tokens = selected?.tokens || [];
  const waitingTokens = tokens.filter((t) => t.status === "waiting");
  const activeToken = selected?.current_token || null;
  const finishedTokens = tokens.filter((t) =>
    ["completed", "skipped", "cancelled"].includes(t.status)
  );

  return (
    <AppShell title="Queue Management">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Queue Control Desk</h1>
            <p className="page-subtitle">
              Operating day: <strong>{operatingDate || "Today"}</strong> · FIFO processing with live 5s sync.
            </p>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={loadQueues}
            disabled={busyAction}
          >
            Refresh Now
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading active queues..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : queues.length === 0 ? (
          <EmptyState
            title="No active queues"
            description="Create or activate a service in Service Management to open a queue."
          />
        ) : (
          <>
            <section className="grid-cards" aria-label="Service queues">
              {queues.map((item) => {
                const isSelected = item.queue.id === selected?.queue?.id;
                return (
                  <button
                    key={item.queue.id}
                    type="button"
                    className="card card-interactive stack-sm"
                    onClick={() => setSelectedQueueId(item.queue.id)}
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      borderColor: isSelected
                        ? "var(--primary-600)"
                        : undefined,
                      boxShadow: isSelected
                        ? "0 0 0 2px rgba(37, 99, 235, 0.16)"
                        : undefined,
                    }}
                  >
                    <div
                      className="row-wrap"
                      style={{ justifyContent: "space-between", inlineSize: "100%" }}
                    >
                      <strong>{item.service?.name}</strong>
                      <StatusBadge status={item.queue.status} />
                    </div>
                    <div
                      className="row-wrap"
                      style={{
                        justifyContent: "space-between",
                        inlineSize: "100%",
                        fontSize: "0.875rem",
                      }}
                    >
                      <span>Waiting: {item.counts.waiting}</span>
                      <span>
                        Current:{" "}
                        <strong className="mono">
                          {item.current_token?.token_number || "—"}
                        </strong>
                      </span>
                      <span>Done: {item.counts.completed}</span>
                    </div>
                  </button>
                );
              })}
            </section>

            {selected && (
              <div className="stack-lg">
                <section className="card stack-md">
                  <div className="card-header" style={{ marginBlockEnd: 0 }}>
                    <div>
                      <span className="mono text-muted" style={{ fontSize: "0.8rem" }}>
                        {selected.service?.code} · Avg {selected.service?.average_service_minutes} min/token
                      </span>
                      <h2 className="card-title" style={{ fontSize: "1.25rem" }}>
                        {selected.service?.name}
                      </h2>
                    </div>

                    <div className="row-wrap">
                      <StatusBadge status={selected.queue.status} />
                      {selected.queue.status !== "open" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-teal"
                          disabled={busyAction}
                          onClick={() =>
                            runQueueAction(
                              () =>
                                adminService.updateQueueStatus(
                                  selected.queue.id,
                                  "open"
                                ),
                              "Queue opened."
                            )
                          }
                        >
                          Open Queue
                        </button>
                      )}
                      {selected.queue.status === "open" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          disabled={busyAction}
                          onClick={() =>
                            runQueueAction(
                              () =>
                                adminService.updateQueueStatus(
                                  selected.queue.id,
                                  "paused"
                                ),
                              "Queue paused."
                            )
                          }
                        >
                          Pause Queue
                        </button>
                      )}
                      {selected.queue.status !== "closed" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-danger"
                          disabled={busyAction}
                          onClick={() =>
                            runQueueAction(
                              () =>
                                adminService.updateQueueStatus(
                                  selected.queue.id,
                                  "closed"
                                ),
                              "Queue closed."
                            )
                          }
                        >
                          Close Queue
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="token-display stack-md">
                    {activeToken ? (
                      <div
                        className="row-wrap"
                        style={{ justifyContent: "space-between", alignItems: "center" }}
                      >
                        <div>
                          <span className="text-muted" style={{ fontSize: "0.8rem", fontWeight: 700 }}>
                            CURRENT ACTIVE TOKEN
                          </span>
                          <div className="row-wrap" style={{ marginBlockStart: "0.25rem" }}>
                            <span className="token-number-hero" style={{ fontSize: "2.25rem" }}>
                              {activeToken.token_number}
                            </span>
                            <StatusBadge status={activeToken.status} />
                          </div>
                          <div className="text-secondary" style={{ fontSize: "0.9rem", marginBlockStart: "0.35rem" }}>
                            Customer: <strong>{activeToken.customer?.full_name}</strong> ({activeToken.customer?.email})
                            {activeToken.notes ? ` · Note: "${activeToken.notes}"` : ""}
                          </div>
                        </div>

                        <div className="row-wrap">
                          {activeToken.status === "called" && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              disabled={busyAction}
                              onClick={() =>
                                runQueueAction(
                                  () => adminService.markServing(activeToken.id),
                                  "Marked as serving."
                                )
                              }
                            >
                              Mark Serving
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-teal"
                            disabled={busyAction}
                            onClick={() =>
                              runQueueAction(
                                () => adminService.markCompleted(activeToken.id),
                                "Marked as completed."
                              )
                            }
                          >
                            Mark Completed
                          </button>
                          <button
                            type="button"
                            className="btn btn-secondary"
                            disabled={busyAction}
                            onClick={() =>
                              setConfirmAction({
                                title: `Skip Token ${activeToken.token_number}?`,
                                message:
                                  "Skipping removes this token from the active counter slot without blocking waiting customers.",
                                confirmLabel: "Skip Token",
                                successMsg: "Token skipped.",
                                run: () => adminService.skipToken(activeToken.id),
                              })
                            }
                          >
                            Skip
                          </button>
                          {activeToken.status === "called" && (
                            <button
                              type="button"
                              className="btn btn-outline-danger"
                              disabled={busyAction}
                              onClick={() =>
                                setConfirmAction({
                                  title: `Cancel Token ${activeToken.token_number}?`,
                                  message:
                                    "Cancelling this token cannot be undone.",
                                  confirmLabel: "Cancel Token",
                                  successMsg: "Token cancelled.",
                                  run: () => adminService.cancelToken(activeToken.id),
                                })
                              }
                            >
                              Cancel
                            </button>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div
                        className="row-wrap"
                        style={{ justifyContent: "space-between", alignItems: "center" }}
                      >
                        <div>
                          <strong style={{ fontSize: "1.05rem" }}>
                            Counter is ready for the next customer
                          </strong>
                          <p className="text-secondary" style={{ fontSize: "0.9rem" }}>
                            {waitingTokens.length} waiting in FIFO order.
                          </p>
                        </div>
                        <button
                          type="button"
                          className="btn btn-primary"
                          disabled={
                            busyAction ||
                            waitingTokens.length === 0 ||
                            selected.queue.status === "closed"
                          }
                          onClick={() =>
                            runQueueAction(
                              () => adminService.callNextCustomer(selected.queue.id),
                              "Called next customer."
                            )
                          }
                        >
                          Call Next Customer
                        </button>
                      </div>
                    )}
                  </div>
                </section>

                <section className="card stack-md">
                  <div className="card-header" style={{ marginBlockEnd: 0 }}>
                    <div>
                      <h3 className="card-title">
                        Waiting Customers ({waitingTokens.length})
                      </h3>
                      <p className="card-subtitle">
                        Ordered strictly by FIFO join sequence.
                      </p>
                    </div>
                  </div>
                  {waitingTokens.length === 0 ? (
                    <p className="text-muted">No waiting customers in this queue.</p>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Pos</th>
                            <th>Token</th>
                            <th>Customer</th>
                            <th>Est. Wait</th>
                            <th>Joined</th>
                            <th>Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {waitingTokens.map((tok, index) => (
                            <tr key={tok.id}>
                              <td>#{index + 1}</td>
                              <td className="mono">
                                <strong>{tok.token_number}</strong>
                              </td>
                              <td>
                                <div style={{ fontWeight: 500 }}>
                                  {tok.customer?.full_name}
                                </div>
                                <div className="text-muted" style={{ fontSize: "0.8rem" }}>
                                  {tok.customer?.email}
                                </div>
                              </td>
                              <td>{tok.estimated_wait_minutes} min</td>
                              <td>{new Date(tok.joined_at).toLocaleTimeString()}</td>
                              <td>
                                <div className="row-wrap" style={{ gap: "0.4rem" }}>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-secondary"
                                    disabled={busyAction}
                                    onClick={() =>
                                      setConfirmAction({
                                        title: `Skip ${tok.token_number}?`,
                                        message: `Mark ${tok.customer?.full_name} (${tok.token_number}) as skipped?`,
                                        confirmLabel: "Skip Customer",
                                        successMsg: "Customer skipped.",
                                        run: () => adminService.skipToken(tok.id),
                                      })
                                    }
                                  >
                                    Skip
                                  </button>
                                  <button
                                    type="button"
                                    className="btn btn-sm btn-outline-danger"
                                    disabled={busyAction}
                                    onClick={() =>
                                      setConfirmAction({
                                        title: `Cancel ${tok.token_number}?`,
                                        message: `Cancel token ${tok.token_number} for ${tok.customer?.full_name}?`,
                                        confirmLabel: "Cancel Token",
                                        successMsg: "Token cancelled.",
                                        run: () => adminService.cancelToken(tok.id),
                                      })
                                    }
                                  >
                                    Cancel
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>

                <section className="card stack-md">
                  <h3 className="card-title">
                    Processed Today ({finishedTokens.length})
                  </h3>
                  {finishedTokens.length === 0 ? (
                    <p className="text-muted">No completed, skipped, or cancelled tokens today yet.</p>
                  ) : (
                    <div className="table-wrap">
                      <table className="data-table">
                        <thead>
                          <tr>
                            <th>Token</th>
                            <th>Customer</th>
                            <th>Status</th>
                            <th>Joined</th>
                            <th>Updated</th>
                          </tr>
                        </thead>
                        <tbody>
                          {finishedTokens.map((tok) => (
                            <tr key={tok.id}>
                              <td className="mono">{tok.token_number}</td>
                              <td>{tok.customer?.full_name}</td>
                              <td>
                                <StatusBadge status={tok.status} />
                              </td>
                              <td>{new Date(tok.joined_at).toLocaleTimeString()}</td>
                              <td>{new Date(tok.updated_at).toLocaleTimeString()}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>
            )}
          </>
        )}
      </div>

      <ConfirmDialog
        open={Boolean(confirmAction)}
        title={confirmAction?.title || ""}
        message={confirmAction?.message || ""}
        confirmLabel={confirmAction?.confirmLabel || "Confirm"}
        busy={busyAction}
        onConfirm={handleConfirm}
        onCancel={() => setConfirmAction(null)}
      />
    </AppShell>
  );
}
