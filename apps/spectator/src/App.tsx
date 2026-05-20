import { Routes, Route } from 'react-router-dom';
import { Home } from './pages/Home.js';
import { SessionPage } from './pages/Session.js';

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<Home />} />
      <Route path="/session/:id" element={<SessionPage />} />
    </Routes>
  );
}
