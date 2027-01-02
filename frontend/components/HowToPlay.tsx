"use client";

export default function HowToPlay({ onClose }: { onClose: () => void }) {
  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card htp-modal"
        role="dialog"
        aria-modal="true"
        aria-label="How to Play Whot"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="htp-head">
          <h3>How to Play Whot</h3>
          <button type="button" className="mini-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        <p className="htp-intro">
          Be the first to empty your hand! Match the <strong>shape</strong> or <strong>number</strong> of the top card, or play a wild <strong>20 (Whot)</strong> card.
        </p>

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
          <h4>Power Cards (toggleable in House Rules)</h4>
          <ul className="htp-list">
            <li><span className="htp-code">1</span> <strong>Hold On</strong> — Play again immediately.</li>
            <li><span className="htp-code">2</span> <strong>Pick Two</strong> — Next player draws 2 cards.</li>
            <li><span className="htp-code">5</span> <strong>Pick Three</strong> — Next player draws 3 cards.</li>
            <li><span className="htp-code">8</span> <strong>Suspension</strong> — Skips the next player.</li>
            <li><span className="htp-code">14</span> <strong>General Market</strong> — Everyone else draws 1; you play again.</li>
            <li><span className="htp-code">20</span> <strong>Whot</strong> — Wild card! Choose any shape for the table.</li>
          </ul>
        </div>

        <div className="htp-section">
          <h4>Extra Rules &amp; Features</h4>
          <ul className="htp-list">
            <li><strong>Defend &amp; Stack:</strong> When enabled, block a <code>2</code> with a <code>2</code> or a <code>5</code> with a <code>5</code> to pass the stacked penalty!</li>
            <li><strong>30s Turn Timer:</strong> Run out of time and the server automatically draws from the market.</li>
            <li><strong>2 Hints / Match:</strong> Cards stay normal — tap <strong>💡 Hint</strong> if you get stuck.</li>
            <li><strong>Ranked Leaderboard:</strong> Sign in with Name, Email &amp; Password to save your points.</li>
          </ul>
        </div>

        <button type="button" className="btn btn-primary" onClick={onClose} style={{ width: "100%", marginTop: 10 }}>
          Got it!
        </button>
      </div>
    </div>
  );
}
