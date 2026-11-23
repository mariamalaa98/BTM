import { useEffect, useRef } from "react";
import { startPulse } from "./btmWebResource.js";
import "./pulse.css";

export function PulseApp() {
  const mountRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;
    return startPulse(mount);
  }, []);

  return (
    <div className="pulse-host">
      <div ref={mountRef} id="pulse-app">
        <div className="loading">Loading Business Transformation Manager…</div>
      </div>
      <div id="env-tag" className="env-tag" />
    </div>
  );
}
