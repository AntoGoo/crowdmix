import { useEffect, useState } from 'react';
import { Routes, Route, Navigate, useNavigate } from 'react-router-dom';
import { LoginPage } from './pages/Login.js';
import { OutputPage } from './pages/Output.js';
import { api, setToken } from './lib/api.js';

function PickSession() {
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<{ id: string; name: string }[]>([]);

  useEffect(() => {
    void api<{ id: string; name: string }[]>('/api/sessions').then(setSessions).catch(() => setSessions([]));
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-4">
      <h1 className="text-2xl font-bold">Choisir une session</h1>
      <ul className="w-full max-w-md space-y-2">
        {sessions.map((s) => (
          <li key={s.id}>
            <button onClick={() => navigate(`/session/${s.id}`)} className="w-full text-left rounded-xl bg-neutral-900 border border-neutral-800 p-3 hover:border-amber-500">
              {s.name} <span className="text-xs text-neutral-500 ml-2">{s.id.slice(0, 8)}</span>
            </button>
          </li>
        ))}
        {sessions.length === 0 && <li className="text-neutral-500 text-sm text-center">Aucune session.</li>}
      </ul>
    </div>
  );
}

export default function App() {
  const [authed, setAuthed] = useState<boolean>(!!localStorage.getItem('crowdmix:token'));

  function logout() {
    setToken(null);
    setAuthed(false);
  }

  if (!authed) {
    return (
      <Routes>
        <Route path="*" element={<LoginPage onLoggedIn={() => setAuthed(true)} />} />
      </Routes>
    );
  }

  return (
    <div className="min-h-screen">
      <nav className="border-b border-neutral-900 bg-neutral-950/70 backdrop-blur sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-2 flex items-center justify-between">
          <span className="font-bold">CROWD:MIX <span className="text-amber-400">Output</span></span>
          <button onClick={logout} className="text-sm text-neutral-400 hover:text-white">Déconnexion</button>
        </div>
      </nav>
      <Routes>
        <Route path="/" element={<PickSession />} />
        <Route path="/session/:id" element={<OutputPage />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </div>
  );
}
