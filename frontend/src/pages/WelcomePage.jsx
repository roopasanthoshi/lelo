import { Link } from "react-router-dom";
import ThemeToggle from "../components/ThemeToggle";
import { useAuth } from "../context/AuthContext";

function WelcomePage() {
  const { user } = useAuth();

  return (
    <div className="welcome-shell">
      {/* Top Bar */}
      <header className="top-nav">
        <Link to="/" className="brand-mark">
          <span className="brand-dot" />
          <span>LeLo</span>
        </Link>

        <div className="top-nav-actions">
          <ThemeToggle />
          {user ? (
            <Link to="/dashboard" className="btn btn-primary btn-sm">
              Dashboard
            </Link>
          ) : (
            <div className="nav-auth-links">
              <Link to="/login" className="btn btn-ghost btn-sm">
                Login
              </Link>
              <Link to="/register" className="btn btn-primary btn-sm">
                Sign Up
              </Link>
            </div>
          )}
        </div>
      </header>

      {/* Hero Section */}
      <main className="welcome-hero">
        <div className="hero-content">
          <span className="pill-badge">100% Free Student Exchange</span>
          <h1 className="hero-title">
            Need It? <span className="accent-text">LeLo.</span>
            <br />
            Have It? <span className="accent-text">DeDo!</span>
          </h1>
          <p className="hero-subtitle">
            Borrow calculators, textbooks, lab coats, chargers, and everyday
            essentials from fellow students—zero fees, zero deposits, zero
            hassle.
          </p>

          <div className="hero-cta">
            {user ? (
              <Link to="/dashboard" className="btn btn-primary btn-lg">
                Open My Dashboard
              </Link>
            ) : (
              <>
                <Link to="/register" className="btn btn-primary btn-lg">
                  Get Started Free
                </Link>
                <Link to="/login" className="btn btn-outline btn-lg">
                  I Already Have an Account
                </Link>
              </>
            )}
          </div>
        </div>

        {/* Feature Highlights */}
        <section className="feature-grid" aria-label="Platform highlights">
          <article className="feature-card">
            <div className="feature-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z" />
              </svg>
            </div>
            <h3>List What You Have</h3>
            <p>
              Got an extra calculator, tripod, or textbook sitting on your shelf?
              List it in seconds so classmates can borrow it.
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </div>
            <h3>Browse &amp; Request</h3>
            <p>
              Search by item name or category, save favorites to your wishlist,
              and send borrowing requests with one click.
            </p>
          </article>

          <article className="feature-card">
            <div className="feature-icon" aria-hidden="true">
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                <polyline points="22 4 12 14.01 9 11.01" />
              </svg>
            </div>
            <h3>Simple Return Tracking</h3>
            <p>
              Owners approve or decline requests and mark items returned—keeping
              availability accurate for everyone.
            </p>
          </article>
        </section>
      </main>
    </div>
  );
}

export default WelcomePage;
