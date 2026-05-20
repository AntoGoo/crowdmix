import { Routes, Route, Navigate, Link } from 'react-router-dom';
import { useAuth } from './lib/auth.js';
import { LoginPage } from './pages/Login.js';
import { DashboardPage } from './pages/Dashboard.js';
import { SessionViewPage } from './pages/SessionView.js';

export default function App() {
  const { authed, logout } = useAuth();

  if (!authed) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen">
      <nav className="border-b border-neutral-900 bg-neutral-950/60 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-3 flex items-center justify-between">
          <Link to="/" className="font-bold tracking-tight">CROWD:MIX <span className="text-fuchsia-400">admin</span></Link>
          <button onClick={logout} className="text-sm text-neutral-400 hover:text-white">Déconnexion</button>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/session/:id" element={<SessionViewPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  );
}
