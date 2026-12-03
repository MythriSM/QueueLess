import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PasswordInput from "../../components/common/PasswordInput";
import PublicNavbar from "../../components/layout/PublicNavbar";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";

export default function AdminLoginPage() {
  const { loginAdmin } = useAuth();
  const { notifySuccess } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const destination = location.state?.from?.pathname || "/admin/dashboard";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await loginAdmin({ email: email.trim(), password });
      notifySuccess("Administrator session started.");
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Administrator login failed."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div>
      <PublicNavbar />
      <main className="auth-page">
        <section className="auth-card stack-md">
          <div>
            <span className="sidebar-badge admin">Administrator Portal</span>
            <h1 className="page-title" style={{ marginBlockStart: "0.5rem" }}>
              Admin Sign In
            </h1>
            <p className="page-subtitle">
              Manage services, call next customers, and monitor queue operations.
            </p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="admin-email">Administrator Email</label>
              <input
                id="admin-email"
                name="email"
                type="email"
                className="input"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                autoComplete="email"
                autoCapitalize="none"
                spellCheck="false"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="admin-password">Password</label>
              <PasswordInput
                id="admin-password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-teal"
              disabled={submitting}
            >
              {submitting ? "Verifying..." : "Sign In to Admin Console"}
            </button>
          </form>

          <p className="text-secondary" style={{ fontSize: "0.9rem", textAlign: "center" }}>
            Looking for customer check-in? <Link to="/login">Customer Login</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
