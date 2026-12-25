import { useCallback, useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { apiRequest } from "../api";
import { useAuth } from "../context/AuthContext";
import {
  ActivityIcon,
  BellIcon,
  BoxIcon,
  HeartIcon,
  HomeIcon,
  InboxIcon,
  LogOutIcon,
  PlusCircleIcon,
  SearchIcon,
  UserIcon,
} from "./Icons";
import CompleteProfileModal from "./CompleteProfileModal";
import ThemeToggle from "./ThemeToggle";

function AppLayout() {
  const { user, logout } = useAuth();
  const location = useLocation();
  const [unreadCount, setUnreadCount] = useState(0);

  // Fetch unread notifications count from the backend
  const refreshUnreadCount = useCallback(async () => {
    try {
      const data = await apiRequest("/api/notifications");
      setUnreadCount(data.unreadCount || 0);
    } catch {
      // Ignore quietly if network momentarily fails
    }
  }, []);

  useEffect(() => {
    refreshUnreadCount();
  }, [refreshUnreadCount, location.pathname]);

  // Desktop sidebar links (all 9 core sections)
  const sidebarLinks = [
    { to: "/dashboard", label: "Home", icon: <HomeIcon /> },
    { to: "/browse", label: "Browse Items", icon: <SearchIcon /> },
    { to: "/add-item", label: "Add Item", icon: <PlusCircleIcon /> },
    { to: "/my-items", label: "My Items", icon: <BoxIcon /> },
    { to: "/requests", label: "Borrow Requests", icon: <InboxIcon /> },
    { to: "/activity", label: "My Activity", icon: <ActivityIcon /> },
    { to: "/wishlist", label: "Wishlist", icon: <HeartIcon /> },
    {
      to: "/notifications",
      label: "Notifications",
      icon: <BellIcon />,
      badge: unreadCount,
    },
    { to: "/profile", label: "Profile", icon: <UserIcon /> },
  ];

  // Mobile bottom navigation links (5 core actions)
  const mobileBottomLinks = [
    { to: "/dashboard", label: "Home", icon: <HomeIcon /> },
    { to: "/browse", label: "Browse", icon: <SearchIcon /> },
    { to: "/add-item", label: "Add", icon: <PlusCircleIcon /> },
    { to: "/requests", label: "Requests", icon: <InboxIcon /> },
    { to: "/profile", label: "Profile", icon: <UserIcon /> },
  ];

  return (
    <div className="app-layout">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Primary desktop navigation">
        <div className="sidebar-top">
          <Link to="/dashboard" className="brand-mark">
            <span className="brand-dot" />
            <span>LeLo</span>
          </Link>
          <p className="brand-subtext">Need It? LeLo. Have It? DeDo!</p>
        </div>

        <nav className="sidebar-nav">
          {sidebarLinks.map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? "active" : ""}`
              }
            >
              <span className="nav-icon">{item.icon}</span>
              <span className="nav-label">{item.label}</span>
              {item.badge > 0 && (
                <span className="nav-badge">{item.badge}</span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="sidebar-theme-box">
            <span className="sidebar-footer-label">Theme</span>
            <ThemeToggle />
          </div>

          <div className="sidebar-user">
            <div className="user-avatar">
              {user?.name?.charAt(0).toUpperCase() || "S"}
            </div>
            <div className="user-meta">
              <strong className="user-name">{user?.name}</strong>
              <span className="user-email">{user?.email}</span>
            </div>
          </div>

          <button
            type="button"
            className="btn btn-outline btn-full btn-sm"
            onClick={logout}
          >
            <LogOutIcon />
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="app-main-wrap">
        {/* Mobile Top Bar */}
        <header className="mobile-header">
          <Link to="/dashboard" className="brand-mark">
            <span className="brand-dot" />
            <span>LeLo</span>
          </Link>

          <div className="mobile-header-actions">
            <ThemeToggle />
            <Link
              to="/wishlist"
              className="icon-nav-btn"
              aria-label="Wishlist"
              title="Wishlist"
            >
              <HeartIcon />
            </Link>
            <Link
              to="/notifications"
              className="icon-nav-btn"
              aria-label="Notifications"
              title="Notifications"
            >
              <BellIcon />
              {unreadCount > 0 && (
                <span className="icon-dot-badge">{unreadCount}</span>
              )}
            </Link>
          </div>
        </header>

        <main className="app-content">
          <Outlet context={{ unreadCount, refreshUnreadCount }} />
        </main>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="bottom-nav" aria-label="Mobile bottom navigation">
        {mobileBottomLinks.map((item) => (
          <NavLink
            key={item.to}
            to={item.to}
            className={({ isActive }) =>
              `bottom-nav-link ${isActive ? "active" : ""}`
            }
          >
            {item.icon}
            <span>{item.label}</span>
          </NavLink>
        ))}
      </nav>
      {/* One-time onboarding prompt for students missing a mobile number */}
      <CompleteProfileModal />
    </div>
  );
}

export default AppLayout;
