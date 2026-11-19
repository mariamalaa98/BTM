import { Routes, Route, Navigate } from "react-router-dom";

function Placeholder({ name }: { name: string }) {
  return (
    <div style={{ padding: 32 }}>
      <h1 style={{ fontSize: 22, margin: 0 }}>{name}</h1>
      <p style={{ color: "#6b7280" }}>Not built yet.</p>
    </div>
  );
}

export function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<Navigate to="/btm" replace />} />
      <Route path="/btm" element={<Placeholder name="BTM" />} />
    </Routes>
  );
}
