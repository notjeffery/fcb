"use client";

import { useTheme } from "@/contexts/theme-provider";

export default function SettingsPage() {
  const { preference, setPreference } = useTheme();

  return (
    <main className="settings-page">
      <style>{`
        .settings-page {
          max-width: 420px;
          margin: 0 auto;
          min-height: 100vh;
          padding: 32px 24px;
        }
        .settings-title {
          font-size: 22px;
          margin-bottom: 24px;
        }
        .settings-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 18px 0;
          border-bottom: 1px solid var(--panel-line);
        }
        .settings-row__label {
          font-size: 15px;
        }
        .settings-row__hint {
          font-size: 13px;
          color: var(--parchment-dim);
          margin-top: 2px;
        }
        .settings-block { padding: 18px 0; border-bottom: 1px solid var(--panel-line); }
        .seg {
          display: flex;
          margin-top: 14px;
          padding: 4px;
          gap: 4px;
          background: var(--panel);
          border: 1px solid var(--panel-line);
          border-radius: 10px;
        }
        .seg button {
          flex: 1;
          padding: 10px 0;
          border: none;
          border-radius: 7px;
          background: transparent;
          color: var(--parchment-dim);
          font-size: 14px;
          cursor: pointer;
        }
        .seg button[data-active="true"] { background: var(--brass); color: var(--ink); font-weight: 600; }
        .toggle {
          position: relative;
          width: 48px;
          height: 28px;
          border-radius: 999px;
          background: var(--panel-line);
          border: none;
          cursor: pointer;
          transition: background 0.2s ease;
        }
        .toggle[data-on="true"] {
          background: var(--brass);
        }
        .toggle__knob {
          position: absolute;
          top: 3px;
          left: 3px;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: var(--parchment);
          transition: transform 0.2s ease;
        }
        .toggle[data-on="true"] .toggle__knob {
          transform: translateX(20px);
        }
      `}</style>

      <h1 className="settings-title display">Settings</h1>

      <div className="settings-block">
        <div className="settings-row__label">Appearance</div>
        <div className="settings-row__hint">
          System follows your phone&apos;s light/dark setting automatically
        </div>
        <div className="seg" role="radiogroup" aria-label="Appearance">
          {(["system", "light", "dark"] as const).map((opt) => (
            <button
              key={opt}
              role="radio"
              aria-checked={preference === opt}
              data-active={preference === opt}
              onClick={() => setPreference(opt)}
            >
              {opt === "system" ? "System" : opt === "light" ? "Light" : "Dark"}
            </button>
          ))}
        </div>
      </div>
    </main>
  );
}
