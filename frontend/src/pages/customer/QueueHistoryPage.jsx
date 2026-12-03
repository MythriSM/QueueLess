import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import AppShell from "../../components/layout/AppShell";
import EmptyState from "../../components/common/EmptyState";
import LoadingSpinner from "../../components/common/LoadingSpinner";
import StatusBadge from "../../components/common/StatusBadge";
import { getErrorMessage } from "../../services/api";
import { customerService } from "../../services/customerService";

export default function QueueHistoryPage() {
  const [tokens, setTokens] = useState([]);
  const [statusFilter, setStatusFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadHistory = useCallback(async () => {
    setLoading(true);
    try {
      const params =
        statusFilter === "all" ? {} : { status: statusFilter };
      const list = await customerService.getTokens(params);
      setTokens(list);
      setError("");
    } catch (err) {
      setError(getErrorMessage(err, "Unable to load queue history."));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    loadHistory();
  }, [loadHistory]);

  return (
    <AppShell title="Queue History">
      <div className="stack-lg">
        <div className="page-header" style={{ marginBlockEnd: 0 }}>
          <div>
            <h1 className="page-title">Queue History</h1>
            <p className="page-subtitle">
              Review all your past and active digital queue tokens.
            </p>
          </div>
          <div className="row-wrap">
            <label htmlFor="history-filter" className="text-secondary" style={{ fontSize: "0.9rem" }}>
              Status:
            </label>
            <select
              id="history-filter"
              className="select"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              style={{ inlineSize: "auto", minInlineSize: "170px" }}
            >
              <option value="all">All Statuses</option>
              <option value="waiting">Waiting</option>
              <option value="called">Called</option>
              <option value="serving">Serving</option>
              <option value="completed">Completed</option>
              <option value="skipped">Skipped</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>
        </div>

        {loading ? (
          <LoadingSpinner label="Loading your queue history..." />
        ) : error ? (
          <div className="alert alert-error">{error}</div>
        ) : tokens.length === 0 ? (
          <EmptyState
            title="No tokens found"
            description="You have no queue tokens matching this filter."
            action={
              <Link to="/customer/join-queue" className="btn btn-primary">
                Join a Queue
              </Link>
            }
          />
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Token</th>
                  <th>Service</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Joined</th>
                  <th>Finished</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map((tok) => {
                  const finishTime =
                    tok.completed_at || tok.cancelled_at || tok.skipped_at;
                  return (
                    <tr key={tok.id}>
                      <td className="mono">
                        <strong>{tok.token_number}</strong>
                      </td>
                      <td>{tok.service?.name}</td>
                      <td>{tok.operating_date}</td>
                      <td>
                        <StatusBadge status={tok.status} />
                      </td>
                      <td>{new Date(tok.joined_at).toLocaleString()}</td>
                      <td>
                        {finishTime ? new Date(finishTime).toLocaleString() : "—"}
                      </td>
                      <td>
                        <Link
                          to={`/customer/tokens/${tok.id}`}
                          className="btn btn-secondary btn-sm"
                        >
                          Details
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </AppShell>
  );
}
