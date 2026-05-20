import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function Home() {
  const navigate = useNavigate();
  const [code, setCode] = useState('');

  function go(e: React.FormEvent) {
    e.preventDefault();
    if (code.trim()) navigate(`/session/${code.trim()}`);
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center p-6 gap-8 bg-gradient-to-b from-neutral-950 via-fuchsia-950/30 to-neutral-950">
      <h1 className="text-5xl font-extrabold tracking-tight text-center">
        CROWD<span className="text-fuchsia-400">:</span>MIX
      </h1>
      <p className="text-neutral-400 text-center max-w-sm">
        Scanne le QR code de la salle pour rejoindre la session.<br />Ou colle l'ID ci-dessous.
      </p>
      <form onSubmit={go} className="w-full max-w-xs space-y-3">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value)}
          placeholder="ID de session"
          className="w-full rounded-xl bg-neutral-900 border border-neutral-800 px-4 py-3 text-center"
        />
        <button className="w-full rounded-xl bg-fuchsia-600 hover:bg-fuchsia-500 py-3 font-semibold">
          Rejoindre
        </button>
      </form>
    </div>
  );
}
