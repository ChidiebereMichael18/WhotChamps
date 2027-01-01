import { Card, ICON, Rules, getCardTag } from "../lib/types";

export default function WhotCard({
  card,
  large,
  hinted,
  shaking,
  canTap,
  rules,
  onClick,
}: {
  card: Card;
  large?: boolean;
  hinted?: boolean;
  shaking?: boolean;
  canTap?: boolean;
  rules?: Rules;
  onClick?: () => void;
}) {
  const isWhot = card.n === 20;
  const tag = getCardTag(card.n, rules);
  const interactive = Boolean(onClick);
  const classes = [
    "whot-card",
    isWhot ? "is-whot" : "",
    large ? "is-large" : "",
    canTap ? "is-tappable" : "",
    hinted ? "is-hinted" : "",
    shaking ? "is-shake" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const content = (
    <>
      {hinted && <span className="card-hint-pill">HINT</span>}
      <span className="pip pip-top">
        <strong>{card.n}</strong>
        <small>{isWhot ? "W" : ICON[card.s]}</small>
      </span>
      <span className="card-center">
        {isWhot ? (
          <span className="whot-emblem">W</span>
        ) : (
          <span className={`shape shape-${card.s}`}>{ICON[card.s]}</span>
        )}
      </span>
      {tag && <span className={`card-tag ${isWhot ? "tag-whot" : ""}`}>{tag}</span>}
      <span className="pip pip-bot" aria-hidden="true">
        <strong>{card.n}</strong>
        <small>{isWhot ? "W" : ICON[card.s]}</small>
      </span>
    </>
  );

  if (!interactive) {
    return (
      <div className={classes} aria-label={`${card.s} ${card.n}`}>
        {content}
      </div>
    );
  }

  return (
    <button
      type="button"
      className={classes}
      onClick={onClick}
      aria-label={`${card.s} ${card.n}${tag ? ` (${tag})` : ""}${hinted ? " — suggested" : ""}`}
    >
      {content}
    </button>
  );
}
