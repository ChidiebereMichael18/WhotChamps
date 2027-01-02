"use client";
import { RULE_META, Rules } from "../lib/types";

export default function HowToPlay({ onClose, rules }: { onClose: () => void; rules?: Rules }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card htp-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Game Rules"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="htp-head">
          <h3>{rules ? "Match Rules" : "Game Rules"}</h3>
          <button type="button" className="mini-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <p className="htp-intro">
          Be first to empty your hand! Match the <strong>shape</strong> or <strong>number</strong> of the top card, or play a wild <strong>20 (Whot)</strong>.
        </p>

        {rules && (
          <div className="htp-section">
            <h4>Active in this match ({rules.startCards} starting cards)</h4>
            <ul className="htp-list">
              {RULE_META.map((m) => {
                const on = Boolean(rules[m.key]);
                return (
                  <li key={m.key} style={{ justifyContent: "space-between", alignItems: "center" }}>
                    <span style={{ display: "flex", alignItems: "baseline", gap: 8 }}>
                      <span className="htp-code">{m.code}</span>
                      <span>
                        <strong>{m.label}</strong>
                        {m.key === "defend" && on
                          ? ` (${rules.defendMode === "block" ? "Block / Cancel" : "Stack 2→4"})`
                          : ""}
                      </span>
                    </span>
                    <span className={`rule-state-pill ${on ? "on" : "off"}`}>{on ? "ON" : "OFF"}</span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}

        <div className="htp-section">
          <h4>Shapes (54-card deck)</h4>
          <div className="htp-shapes">
            <span>● Circle</span>
            <span>▲ Triangle</span>
            <span>✚ Cross</span>
            <span>■ Square</span>
            <span>★ Star</span>
            <span>W Whot (20)</span>
          </div>
        </div>

        <div className="htp-section">
          <h4>Special Cards</h4>
          <ul className="htp-list">
            <li><span className="htp-code">1</span> <strong>Hold On</strong> — Play again immediately.</li>
            <li><span className="htp-code">2</span> <strong>Pick Two</strong> — Next player draws 2 cards.</li>
            <li><span className="htp-code">5</span> <strong>Pick Three</strong> — Next player draws 3 cards.</li>
            <li><span className="htp-code">8</span> <strong>Suspension</strong> — Skips the next player.</li>
            <li><span className="htp-code">14</span> <strong>General Market</strong> — Unavoidable! Others draw 1.</li>
            <li><span className="htp-code">20</span> <strong>Whot</strong> — Wild card; pick any shape.</li>
          </ul>
        </div>

        <div className="htp-section">
          <h4>Good to know</h4>
          <ul className="htp-list">
            <li><strong>Defend:</strong> Counter a <code>2</code> with <code>2</code> or <code>5</code> with <code>5</code> (Stack or Block in 1v1).</li>
            <li><strong>30s Turn Timer:</strong> Run out of time and the server draws for you.</li>
            <li><strong>Hints:</strong> <code>2</code> (Easy) · <code>3</code> (Hard) · <code>5</code> (Impossible).</li>
          </ul>
        </div>

        <button type="button" className="btn btn-primary" onClick={onClose} style={{ width: "100%", marginTop: 12 }}>
          Got it!
        </button>
      </div>
    </div>
  );
}
