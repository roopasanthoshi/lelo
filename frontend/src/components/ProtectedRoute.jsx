import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

// Blocks unauthenticated visitors from opening private pages
function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="center-screen">
        <div className="spinner" aria-label="Loading session" />
        <p className="muted-text">Checking your session...</p>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return children;
}

export default ProtectedRoute;
