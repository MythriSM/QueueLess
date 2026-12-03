import { useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";

const CUSTOMER_LINKS = [
  { to: "/customer/dashboard", label: "Dashboard" },
  { to: "/customer/services", label: "Browse Services" },
  { to: "/customer/join-queue", label: "Join Queue" },
  { to: "/customer/token", label: "Digital Token" },
  { to: "/customer/live-queue", label: "Live Queue" },
  { to: "/customer/history", label: "Queue History" },
  { to: "/customer/profile", label: "My Profile" },
];

const ADMIN_LINKS = [
  { to: "/admin/dashboard", label: "Dashboard" },
  { to: "/admin/queues", label: "Queue Management" },
  { to: "/admin/services", label: "Service Management" },
  { to: "/admin/customers", label: "Customers" },
  { to: "/admin/analytics", label: "Queue Analytics" },
  { to: "/admin/profile", label: "Admin Profile" },
];

export default function AppShell({ title, children }) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const isAdmin = user?.role === "admin";
  const navLinks = isAdmin ? ADMIN_LINKS : CUSTOMER_LINKS;

  const handleLogout = async () => {
    await logout();
    navigate(isAdmin ? "/admin/login" : "/login", { replace: true });
  };

  return (
    <div className="app-shell">
      {sidebarOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`app-sidebar ${sidebarOpen ? "open" : ""}`}
        aria-label="Workspace navigation"
      >
        <div className="row-wrap" style={{ justifyContent: "space-between" }}>
          <Link to="/" className="brand-mark">
            <span className="brand-icon" aria-hidden="true">
              Q
            </span>
            <span>QueueLess</span>
          </Link>
          <span className={`sidebar-badge ${isAdmin ? "admin" : ""}`}>
            {isAdmin ? "Admin" : "Customer"}
          </span>
        </div>

        <nav className="sidebar-nav">
          {navLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `nav-link ${isActive ? "active" : ""}`
              }
              onClick={() => setSidebarOpen(false)}
            >
              {item.label}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="user-chip-name">{user?.full_name}</span>
            <span className="user-chip-email">{user?.email}</span>
          </div>
          <button
            type="button"
            className="btn btn-secondary btn-sm"
            onClick={handleLogout}
          >
            Sign Out
          </button>
        </div>
      </aside>

      <div className="app-main-wrap">
        <header className="app-topbar">
          <div className="row-wrap">
            <button
              type="button"
              className="btn btn-secondary btn-sm mobile-menu-btn"
              onClick={() => setSidebarOpen((v) => !v)}
              aria-expanded={sidebarOpen}
              aria-label="Toggle navigation menu"
            >
              Menu
            </button>
            <span style={{ fontWeight: 600, color: "var(--text-primary)" }}>
              {title}
            </span>
          </div>
          <div className="row-wrap">
            <span className="text-muted" style={{ fontSize: "0.85rem" }}>
              {new Date().toLocaleDateString(undefined, {
                weekday: "short",
                month: "short",
                day: "numeric",
              })}
            </span>
          </div>
        </header>

        <main className="app-content">{children}</main>
      </div>
    </div>
  );
}
