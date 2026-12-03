import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import PasswordInput from "../../components/common/PasswordInput";
import PublicNavbar from "../../components/layout/PublicNavbar";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";

export default function LoginPage() {
  const { loginCustomer } = useAuth();
  const { notifySuccess } = useToast();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const destination =
    location.state?.from?.pathname || "/customer/dashboard";

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      await loginCustomer({ email: email.trim(), password });
      notifySuccess("Signed in successfully.");
      navigate(destination, { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Login failed."));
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
            <h1 className="page-title">Customer Sign In</h1>
            <p className="page-subtitle">
              Access your active queue tokens, live position, and service history.
            </p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="cust-email">Email Address</label>
              <input
                id="cust-email"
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
              <label htmlFor="cust-password">Password</label>
              <PasswordInput
                id="cust-password"
                name="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Signing In..." : "Sign In"}
            </button>
          </form>

          <div
            className="stack-sm text-secondary"
            style={{ fontSize: "0.9rem", textAlign: "center" }}
          >
            <p>
              New to QueueLess? <Link to="/register">Create an account</Link>
            </p>
            <p>
              Staff member? <Link to="/admin/login">Administrator Login</Link>
            </p>
          </div>
        </section>
      </main>
    </div>
  );
}
