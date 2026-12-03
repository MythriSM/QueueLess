import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

export default function PublicNavbar() {
  const { isAuthenticated, user, logout } = useAuth();

  const dashboardHref =
    user?.role === "admin" ? "/admin/dashboard" : "/customer/dashboard";

  return (
    <header className="public-nav">
      <div className="public-nav-inner">
        <Link to="/" className="brand-mark">
          <span className="brand-icon" aria-hidden="true">
            Q
          </span>
          <span>QueueLess</span>
        </Link>

        <nav className="row-wrap" aria-label="Primary navigation">
          {isAuthenticated && user ? (
            <>
              <Link to={dashboardHref} className="btn btn-primary btn-sm">
                Go to Dashboard
              </Link>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={logout}
              >
                Log out
              </button>
            </>
          ) : (
            <>
              <Link to="/admin/login" className="btn btn-secondary btn-sm">
                Admin Portal
              </Link>
              <Link to="/login" className="btn btn-secondary btn-sm">
                Customer Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Create Account
              </Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
