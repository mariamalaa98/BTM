import { useState, type ReactNode } from "react";
import { Link, useLocation } from "react-router-dom";

const COLORS = {
  topbar: "#0f1a12",
  sidebar: "#141d16",
  sidebarBorder: "#243026",
  active: "#1f2a21",
  accent: "#e8a24a",
  text: "#e7ece8",
  textMuted: "#8fa094",
  content: "#f5f3ee",
};

interface NavItem {
  to: string;
  label: string;
  icon: string;
}

const NAV: NavItem[] = [
  { to: "/btm", label: "BTM", icon: "▦" },
];

export function MainLayout({ children }: { children: ReactNode }) {
  const { pathname } = useLocation();
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100vh", fontFamily: "system-ui, -apple-system, sans-serif" }}>
      {/* Top bar */}
      <header
        style={{
          height: 56,
          background: COLORS.topbar,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 20px",
          color: COLORS.text,
          flexShrink: 0,
        }}
      >


        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          <span style={{ letterSpacing: 2, opacity: 0.8 }}>⣿</span>
          <strong style={{ fontSize: 15 }}>Andalusia Group</strong>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div
            style={{
              width: 34,
              height: 34,
              borderRadius: "50%",
              background: "#c9a15f",
              color: "#1b1b1b",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: 12,
              fontWeight: 700,
            }}
          >
            CM
          </div>
          <div style={{ lineHeight: 1.2 }}>
            <div style={{ fontSize: 13, fontWeight: 600 }}>CM</div>
            <div style={{ fontSize: 11, color: COLORS.textMuted }}>Role scoped access</div>
          </div>
        </div>
      </header>

      <div style={{ display: "flex", flex: 1, minHeight: 0 }}>
        {/* Sidebar */}
        <aside
          style={{
            width: collapsed ? 68 : 260,
            background: COLORS.sidebar,
            color: COLORS.text,
            display: "flex",
            flexDirection: "column",
            flexShrink: 0,
            transition: "width 0.2s ease",
          }}
        >
          <div
            style={{
              padding: "20px 20px 18px",
              borderBottom: `1px solid ${COLORS.sidebarBorder}`,
              display: "flex",
              alignItems: "center",
              justifyContent: collapsed ? "center" : "space-between",
            }}
          >
            {!collapsed && (
              <h1 style={{ fontSize: 19, fontWeight: 800, margin: 0, lineHeight: 1.15 }}>
                BTM
              </h1>
            )}
            <button
              aria-label="Toggle menu"
              onClick={() => setCollapsed((c) => !c)}
              style={{
                width: 32,
                height: 32,
                borderRadius: 6,
                border: `1px solid ${COLORS.sidebarBorder}`,
                background: "transparent",
                color: COLORS.text,
                cursor: "pointer",
                flexShrink: 0,
              }}
            >
              ≡
            </button>
          </div>

          <nav style={{ padding: 12, display: "flex", flexDirection: "column", gap: 2 }}>
            {NAV.map((item) => {
              const active = pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  title={collapsed ? item.label : undefined}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 12,
                    padding: "11px 14px",
                    borderRadius: 8,
                    textDecoration: "none",
                    fontSize: 14,
                    color: active ? COLORS.text : COLORS.textMuted,
                    background: active ? COLORS.active : "transparent",
                    fontWeight: active ? 600 : 500,
                    justifyContent: collapsed ? "center" : "flex-start",
                    whiteSpace: "nowrap",
                    overflow: "hidden",
                  }}
                >
                  <span style={{ width: 18, textAlign: "center", opacity: 0.9, flexShrink: 0 }}>{item.icon}</span>
                  {!collapsed && item.label}
                </Link>
              );
            })}
          </nav>
        </aside>

        {/* Content */}
        <main style={{ flex: 1, background: COLORS.content, overflow: "auto" }}>{children}</main>
      </div>
    </div>
  );
}