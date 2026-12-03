import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import PasswordInput from "../../components/common/PasswordInput";
import PublicNavbar from "../../components/layout/PublicNavbar";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { getErrorMessage } from "../../services/api";

export default function RegisterPage() {
  const { registerCustomer } = useAuth();
  const { notifySuccess } = useToast();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    full_name: "",
    email: "",
    phone: "",
    password: "",
    confirm_password: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (form.password !== form.confirm_password) {
      setError("Passwords do not match.");
      return;
    }

    setSubmitting(true);
    try {
      await registerCustomer({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim() || null,
        password: form.password,
      });
      notifySuccess("Welcome to QueueLess! Your account is ready.");
      navigate("/customer/dashboard", { replace: true });
    } catch (err) {
      setError(getErrorMessage(err, "Registration failed."));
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
            <h1 className="page-title">Create Customer Account</h1>
            <p className="page-subtitle">
              Register to join queues digitally and monitor your wait time.
            </p>
          </div>

          {error && (
            <div className="alert alert-error" role="alert">
              {error}
            </div>
          )}

          <form className="form-stack" onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="reg-name">Full Name</label>
              <input
                id="reg-name"
                name="full_name"
                type="text"
                className="input"
                value={form.full_name}
                onChange={handleChange}
                autoComplete="name"
                minLength={2}
                maxLength={120}
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-email">Email Address</label>
              <input
                id="reg-email"
                name="email"
                type="email"
                className="input"
                value={form.email}
                onChange={handleChange}
                autoComplete="email"
                autoCapitalize="none"
                spellCheck="false"
                required
              />
            </div>

            <div className="field">
              <label htmlFor="reg-phone">Phone Number (optional)</label>
              <input
                id="reg-phone"
                name="phone"
                type="tel"
                className="input"
                value={form.phone}
                onChange={handleChange}
                autoComplete="tel"
                placeholder="+1-555-0199"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-password">Password</label>
              <span id="reg-pw-hint" className="field-hint">
                Minimum 8 characters.
              </span>
              <PasswordInput
                id="reg-password"
                name="password"
                value={form.password}
                onChange={handleChange}
                autoComplete="new-password"
                minLength={8}
                describedBy="reg-pw-hint"
              />
            </div>

            <div className="field">
              <label htmlFor="reg-confirm">Confirm Password</label>
              <PasswordInput
                id="reg-confirm"
                name="confirm_password"
                value={form.confirm_password}
                onChange={handleChange}
                autoComplete="new-password"
                minLength={8}
              />
            </div>

            <button
              type="submit"
              className="btn btn-primary"
              disabled={submitting}
            >
              {submitting ? "Creating Account..." : "Create Account"}
            </button>
          </form>

          <p className="text-secondary" style={{ fontSize: "0.9rem", textAlign: "center" }}>
            Already registered? <Link to="/login">Sign in as Customer</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
