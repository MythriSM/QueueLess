import { useCallback, useEffect, useId, useRef, useState } from "react";
import ConfirmDialog from "../../components/common/ConfirmDialog";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import AppShell from "../../components/layout/AppShell";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";
import { adminService } from "../../services/adminService";

const EMPTY_FORM = {
  name: "",
  code: "",
  description: "",
  average_service_minutes: 10,
  max_daily_tokens: "",
  is_active: true,
  is_accepting_tokens: true,
};

export default function ServiceManagementPage() {
  const { notifySuccess, notifyError } = useToast();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [modalOpen, setModalOpen] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);

  const [deactivateTarget, setDeactivateTarget] = useState(null);
  const [deactivating, setDeactivating] = useState(false);

  const modalRef = useRef(null);
  const modalTitleId = useId();

  const loadServices = useCallback(async () => {
    try {
      const list = await adminService.getServices();
      setServices(list);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load services."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadServices();
  }, [loadServices]);

  useEffect(() => {
    const dialog = modalRef.current;
    if (!dialog) return;
    if (modalOpen && !dialog.open) {
      dialog.showModal();
    } else if (!modalOpen && dialog.open) {
      dialog.close();
    }
  }, [modalOpen]);

  const openCreateModal = () => {
    setEditingService(null);
    setForm(EMPTY_FORM);
    setModalOpen(true);
  };

  const openEditModal = (svc) => {
    setEditingService(svc);
    setForm({
      name: svc.name,
      code: svc.code,
      description: svc.description,
      average_service_minutes: svc.average_service_minutes,
      max_daily_tokens: svc.max_daily_tokens ?? "",
      is_active: Boolean(svc.is_active),
      is_accepting_tokens: Boolean(svc.is_accepting_tokens),
    });
    setModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        code: form.code.trim().toUpperCase(),
        description: form.description.trim(),
        average_service_minutes: Number(form.average_service_minutes),
        max_daily_tokens:
          form.max_daily_tokens === "" ? null : Number(form.max_daily_tokens),
        is_active: Boolean(form.is_active),
        is_accepting_tokens: Boolean(form.is_accepting_tokens),
      };

      if (editingService) {
        await adminService.updateService(editingService.id, payload);
        notifySuccess("Service updated successfully.");
      } else {
        await adminService.createService(payload);
        notifySuccess("Service created successfully.");
      }
      setModalOpen(false);
      await loadServices();
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to save service."));
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAccepting = async (svc) => {
    try {
      await adminService.updateService(svc.id, {
        is_accepting_tokens: !svc.is_accepting_tokens,
      });
      notifySuccess(
        `${svc.name} is now ${!svc.is_accepting_tokens ? "accepting tokens" : "paused for new tokens"}.`
      );
      await loadServices();
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to toggle availability."));
    }
  };

  const handleToggleActive = async (svc) => {
    try {
      await adminService.updateService(svc.id, {
        is_active: !svc.is_active,
        is_accepting_tokens: !svc.is_active ? true : false,
      });
      notifySuccess(
        `${svc.name} has been ${!svc.is_active ? "reactivated" : "deactivated"}.`
      );
      await loadServices();
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to update service state."));
    }
  };

  const handleConfirmDeactivate = async () => {
    if (!deactivateTarget) return;
    setDeactivating(true);
    try {
      const res = await adminService.deactivateService(deactivateTarget.id, true);
      notifySuccess(res.message || "Service removed/deactivated.");
      setDeactivateTarget(null);
      await loadServices();
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to deactivate service."));
    } finally {
      setDeactivating(false);
    }
  };

  return (
    <AppShell title="Service Management">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Service Management</h1>
            <p className="page-subtitle">
              Create services, set average durations, and control queue availability.
            </p>
          </div>
          <button type="button" className="btn btn-primary" onClick={openCreateModal}>
            + Create Service
          </button>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading services..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : services.length === 0 ? (
          <EmptyState
            title="No services configured"
            description="Create your first service so customers can join digital queues."
            action={
              <button
                type="button"
                className="btn btn-primary"
                onClick={openCreateModal}
              >
                Create Service
              </button>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Service</th>
                  <th>Avg Duration</th>
                  <th>Waiting Today</th>
                  <th>Availability</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {services.map((svc) => (
                  <tr key={svc.id}>
                    <td className="mono">
                      <strong>{svc.code}</strong>
                    </td>
                    <td>
                      <div style={{ fontWeight: 600 }}>{svc.name}</div>
                      <div className="text-muted" style={{ fontSize: "0.82rem", maxInlineSize: "340px" }}>
                        {svc.description}
                      </div>
                    </td>
                    <td>{svc.average_service_minutes} min</td>
                    <td>{svc.today_queue?.waiting_count ?? 0}</td>
                    <td>
                      <button
                        type="button"
                        className="btn btn-sm btn-secondary"
                        onClick={() => handleToggleAccepting(svc)}
                        disabled={!svc.is_active}
                      >
                        {svc.is_accepting_tokens ? "Accepting Tokens" : "Paused"}
                      </button>
                    </td>
                    <td>
                      <StatusBadge status={svc.is_active ? "open" : "closed"} />
                    </td>
                    <td>
                      <div className="row-wrap" style={{ gap: "0.45rem" }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => openEditModal(svc)}
                        >
                          Edit
                        </button>
                        {svc.is_active ? (
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger"
                            onClick={() => setDeactivateTarget(svc)}
                          >
                            Deactivate
                          </button>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-sm btn-teal"
                            onClick={() => handleToggleActive(svc)}
                          >
                            Activate
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <dialog
        ref={modalRef}
        className="ql-dialog"
        aria-labelledby={modalTitleId}
        onClose={() => setModalOpen(false)}
      >
        <div className="ql-dialog-body">
          <h2 id={modalTitleId} className="card-title" style={{ fontSize: "1.2rem" }}>
            {editingService ? `Edit ${editingService.name}` : "Create New Service"}
          </h2>

          <form className="form-stack" style={{ marginBlockStart: "1rem" }} onSubmit={handleSave}>
            <div className="field">
              <label htmlFor="svc-name">Service Name</label>
              <input
                id="svc-name"
                type="text"
                className="input"
                value={form.name}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                minLength={2}
                maxLength={120}
                required
                autoFocus
              />
            </div>

            <div className="field">
              <label htmlFor="svc-code">Token Prefix Code</label>
              <span id="svc-code-hint" className="field-hint">
                2–12 uppercase letters/numbers (e.g., GEN, BIL, DOC).
              </span>
              <input
                id="svc-code"
                type="text"
                className="input mono"
                value={form.code}
                onChange={(e) =>
                  setForm((p) => ({ ...p, code: e.target.value.toUpperCase() }))
                }
                pattern="[A-Z0-9]{2,12}"
                minLength={2}
                maxLength={12}
                aria-describedby="svc-code-hint"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="svc-desc">Description</label>
              <textarea
                id="svc-desc"
                className="textarea"
                value={form.description}
                onChange={(e) =>
                  setForm((p) => ({ ...p, description: e.target.value }))
                }
                minLength={5}
                maxLength={2000}
                required
              />
            </div>

            <div className="grid-two">
              <div className="field">
                <label htmlFor="svc-avg">Avg Service Time (min)</label>
                <input
                  id="svc-avg"
                  type="number"
                  className="input"
                  min={1}
                  max={240}
                  value={form.average_service_minutes}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      average_service_minutes: e.target.value,
                    }))
                  }
                  required
                />
              </div>

              <div className="field">
                <label htmlFor="svc-max">Max Daily Tokens (optional)</label>
                <input
                  id="svc-max"
                  type="number"
                  className="input"
                  min={1}
                  max={10000}
                  value={form.max_daily_tokens}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, max_daily_tokens: e.target.value }))
                  }
                  placeholder="Unlimited"
                />
              </div>
            </div>

            <div className="checkbox-row">
              <input
                id="svc-accepting"
                type="checkbox"
                checked={form.is_accepting_tokens}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    is_accepting_tokens: e.target.checked,
                  }))
                }
              />
              <label htmlFor="svc-accepting">
                Accepting new digital queue tokens
              </label>
            </div>

            <div className="checkbox-row">
              <input
                id="svc-active"
                type="checkbox"
                checked={form.is_active}
                onChange={(e) =>
                  setForm((p) => ({ ...p, is_active: e.target.checked }))
                }
              />
              <label htmlFor="svc-active">Service is active</label>
            </div>

            <div className="ql-dialog-actions">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={() => setModalOpen(false)}
                disabled={saving}
              >
                Cancel
              </button>
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving
                  ? "Saving..."
                  : editingService
                  ? "Save Changes"
                  : "Create Service"}
              </button>
            </div>
          </form>
        </div>
      </dialog>

      <ConfirmDialog
        open={Boolean(deactivateTarget)}
        title="Deactivate or Delete Service?"
        message={`If "${deactivateTarget?.name}" has no historical tokens it will be deleted permanently; otherwise it will be deactivated cleanly without losing history.`}
        confirmLabel="Confirm"
        cancelLabel="Keep Service"
        busy={deactivating}
        onConfirm={handleConfirmDeactivate}
        onCancel={() => setDeactivateTarget(null)}
      />
    </AppShell>
  );
}
