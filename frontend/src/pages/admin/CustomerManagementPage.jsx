import { useCallback, useEffect, useId, useRef, useState } from "react";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import AppShell from "../../components/layout/AppShell";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";
import { adminService } from "../../services/adminService";

export default function CustomerManagementPage() {
  const { notifySuccess, notifyError } = useToast();

  const [customers, setCustomers] = useState([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [detailOpen, setDetailOpen] = useState(false);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailData, setDetailData] = useState(null);

  const dialogRef = useRef(null);
  const dialogTitleId = useId();

  const loadCustomers = useCallback(async (q = "") => {
    setLoading(true);
    try {
      const list = await adminService.getCustomers(q);
      setCustomers(list);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Failed to load customers."));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadCustomers();
  }, [loadCustomers]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (detailOpen && !dialog.open) {
      dialog.showModal();
    } else if (!detailOpen && dialog.open) {
      dialog.close();
    }
  }, [detailOpen]);

  const handleSearchSubmit = (e) => {
    e.preventDefault();
    loadCustomers(search.trim());
  };

  const handleToggleStatus = async (cust) => {
    try {
      const res = await adminService.updateCustomerStatus(
        cust.id,
        !cust.is_active
      );
      notifySuccess(res.message || "Customer status updated.");
      await loadCustomers(search.trim());
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to update customer status."));
    }
  };

  const openDetailModal = async (custId) => {
    setDetailOpen(true);
    setDetailLoading(true);
    setDetailData(null);
    try {
      const data = await adminService.getCustomerDetail(custId);
      setDetailData(data);
    } catch (err) {
      notifyError(getErrorMessage(err, "Failed to load customer history."));
      setDetailOpen(false);
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <AppShell title="Customer Management">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Registered Customers</h1>
            <p className="page-subtitle">
              Search customers, inspect token history, and manage account access.
            </p>
          </div>
          <search>
            <form className="row-wrap" onSubmit={handleSearchSubmit}>
              <label htmlFor="customer-search" className="visually-hidden">
                Search customers
              </label>
              <input
                id="customer-search"
                type="search"
                className="input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Name, email, or phone..."
                style={{ minInlineSize: "240px" }}
              />
              <button type="submit" className="btn btn-primary btn-sm">
                Search
              </button>
            </form>
          </search>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading customers..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : customers.length === 0 ? (
          <EmptyState
            title="No customers found"
            description="Try clearing your search query or wait for customers to register."
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Customer</th>
                  <th>Phone</th>
                  <th>Active Token</th>
                  <th>Completed / Total</th>
                  <th>Account</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {customers.map((cust) => (
                  <tr key={cust.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{cust.full_name}</div>
                      <div className="text-muted" style={{ fontSize: "0.82rem" }}>
                        {cust.email}
                      </div>
                    </td>
                    <td>{cust.phone || "—"}</td>
                    <td>
                      {cust.active_token ? (
                        <div className="row-wrap" style={{ gap: "0.4rem" }}>
                          <span className="mono">
                            <strong>{cust.active_token.token_number}</strong>
                          </span>
                          <StatusBadge status={cust.active_token.status} />
                        </div>
                      ) : (
                        <span className="text-muted">None</span>
                      )}
                    </td>
                    <td>
                      {cust.completed_tokens} / {cust.total_tokens}
                    </td>
                    <td>
                      <StatusBadge status={cust.is_active ? "open" : "closed"} />
                    </td>
                    <td>
                      <div className="row-wrap" style={{ gap: "0.4rem" }}>
                        <button
                          type="button"
                          className="btn btn-sm btn-secondary"
                          onClick={() => openDetailModal(cust.id)}
                        >
                          History
                        </button>
                        <button
                          type="button"
                          className={`btn btn-sm ${
                            cust.is_active ? "btn-outline-danger" : "btn-teal"
                          }`}
                          onClick={() => handleToggleStatus(cust)}
                        >
                          {cust.is_active ? "Deactivate" : "Activate"}
                        </button>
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
        ref={dialogRef}
        className="ql-dialog"
        style={{ maxInlineSize: "min(680px, calc(100vw - 2rem))" }}
        aria-labelledby={dialogTitleId}
        onClose={() => setDetailOpen(false)}
      >
        <div className="ql-dialog-body stack-md">
          <h2 id={dialogTitleId} className="card-title" style={{ fontSize: "1.2rem" }}>
            {detailData?.customer
              ? `Token History — ${detailData.customer.full_name}`
              : "Customer Details"}
          </h2>

          {detailLoading ? (
            <LoadingSpinner label="Loading customer tokens..." />
          ) : detailData ? (
            <>
              <div className="text-secondary" style={{ fontSize: "0.9rem" }}>
                {detailData.customer.email} · {detailData.customer.phone || "No phone"}
              </div>
              {detailData.tokens.length === 0 ? (
                <p className="text-muted">No queue tokens recorded for this customer.</p>
              ) : (
                <div className="table-wrap" style={{ maxBlockSize: "340px", overflowY: "auto" }}>
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Token</th>
                        <th>Service</th>
                        <th>Date</th>
                        <th>Status</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detailData.tokens.map((tok) => (
                        <tr key={tok.id}>
                          <td className="mono">{tok.token_number}</td>
                          <td>{tok.service?.name}</td>
                          <td>{tok.operating_date}</td>
                          <td>
                            <StatusBadge status={tok.status} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : null}

          <div className="ql-dialog-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => setDetailOpen(false)}
              autoFocus
            >
              Close
            </button>
          </div>
        </div>
      </dialog>
    </AppShell>
  );
}
