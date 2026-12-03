import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";
import { customerService } from "../../services/customerService";

export default function JoinQueuePage() {
  const { serviceId } = useParams();
  const navigate = useNavigate();
  const { notifySuccess, notifyError } = useToast();

  const [services, setServices] = useState([]);
  const [selectedServiceId, setSelectedServiceId] = useState(serviceId || "");
  const [notes, setNotes] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const loadServices = useCallback(async () => {
    try {
      const list = await customerService.getServices();
      setServices(list);
      if (!selectedServiceId && list.length > 0) {
        const firstOpen = list.find(
          (s) => s.is_accepting_tokens && (s.today_queue?.status || "open") === "open"
        );
        setSelectedServiceId(String((firstOpen || list[0]).id));
      }
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load services."));
    } finally {
      setLoading(false);
    }
  }, [selectedServiceId]);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  useEffect(() => {
    if (serviceId) {
      setSelectedServiceId(String(serviceId));
    }
  }, [serviceId]);

  const selectedService = services.find(
    (s) => String(s.id) === String(selectedServiceId)
  );
  const todayQueue = selectedService?.today_queue || {};
  const isAvailable =
    selectedService &&
    selectedService.is_accepting_tokens &&
    (todayQueue.status || "open") === "open";

  const handleJoin = async (e) => {
    e.preventDefault();
    if (!selectedService) return;
    setSubmitting(true);
    setError("");
    try {
      const data = await customerService.joinQueue({
        service_id: Number(selectedService.id),
        notes: notes.trim() || null,
      });
      notifySuccess(`Token ${data.token.token_number} generated!`);
      navigate(`/customer/tokens/${data.token.id}`);
    } catch (err) {
      const msg = getErrorMessage(err, "Unable to join queue.");
      setError(msg);
      notifyError(msg);
      const existingId = err?.response?.data?.details?.existing_token_id;
      if (existingId) {
        navigate(`/customer/tokens/${existingId}`);
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell title="Join Queue">
      <div className="stack-lg" style={{ maxInlineSize: "760px" }}>
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Join a Service Queue</h1>
            <p className="page-subtitle">
              Select a service to receive an automatic FIFO digital queue token.
            </p>
          </div>
          <Link to="/customer/services" className="btn btn-secondary btn-sm">
            Back to Services
          </Link>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading queue options..." />
        ) : (
          <section className="card stack-md">
            {error && (
              <div className="alert alert-error" role="alert">
                {error}
              </div>
            )}

            <form className="form-stack" onSubmit={handleJoin}>
              <div className="field">
                <label htmlFor="join-service-select">Select Service</label>
                <select
                  id="join-service-select"
                  name="service_id"
                  className="select"
                  value={selectedServiceId}
                  onChange={(e) => setSelectedServiceId(e.target.value)}
                  required
                >
                  {services.map((svc) => (
                    <option key={svc.id} value={svc.id}>
                      {svc.name} ({svc.code}) — {svc.today_queue?.waiting_count ?? 0} waiting
                    </option>
                  ))}
                </select>
              </div>

              {selectedService && (
                <div
                  className="stack-sm"
                  style={{
                    padding: "1rem",
                    borderRadius: "var(--radius-md)",
                    background: "var(--bg-muted)",
                    border: "1px solid var(--border-subtle)",
                  }}
                >
                  <div className="row-wrap" style={{ justifyContent: "space-between" }}>
                    <strong>{selectedService.name}</strong>
                    <StatusBadge
                      status={
                        selectedService.is_accepting_tokens
                          ? todayQueue.status || "open"
                          : "closed"
                      }
                    />
                  </div>
                  <p className="text-secondary" style={{ fontSize: "0.9rem" }}>
                    {selectedService.description}
                  </p>
                  <div className="row-wrap" style={{ justifyContent: "space-between", fontSize: "0.9rem" }}>
                    <span>
                      Waiting Ahead: <strong>{todayQueue.waiting_count ?? 0}</strong>
                    </span>
                    <span>
                      Avg Duration: <strong>{selectedService.average_service_minutes} min</strong>
                    </span>
                    <span>
                      Est. Wait: <strong>{todayQueue.estimated_wait_minutes ?? 0} min</strong>
                    </span>
                  </div>
                </div>
              )}

              {selectedService?.customer_active_token_id && (
                <div className="alert alert-info">
                  You already have an active token in this queue.{" "}
                  <Link to={`/customer/tokens/${selectedService.customer_active_token_id}`}>
                    View your active token
                  </Link>
                  .
                </div>
              )}

              <div className="field">
                <label htmlFor="join-notes">Visit Notes (optional)</label>
                <span id="join-notes-hint" className="field-hint">
                  Briefly describe what you need help with (max 500 characters).
                </span>
                <textarea
                  id="join-notes"
                  name="notes"
                  className="textarea"
                  maxLength={500}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="e.g., Need assistance with invoice #2045"
                  aria-describedby="join-notes-hint"
                />
              </div>

              <div className="row-wrap">
                <button
                  type="submit"
                  className="btn btn-primary"
                  disabled={
                    submitting ||
                    !isAvailable ||
                    Boolean(selectedService?.customer_active_token_id)
                  }
                >
                  {submitting ? "Generating Token..." : "Generate Digital Token"}
                </button>
                <Link to="/customer/dashboard" className="btn btn-secondary">
                  Cancel
                </Link>
              </div>
            </form>
          </section>
        )}
      </div>
    </AppShell>
  );
}
