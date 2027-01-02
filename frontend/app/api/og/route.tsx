import { ImageResponse } from "next/og";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawName = (searchParams.get("winner") || "Champion").trim().slice(0, 16);
  const rawPts = Number(searchParams.get("pts") || 0);
  const pts = Number.isFinite(rawPts) && rawPts > 0 && rawPts <= 10 ? Math.floor(rawPts) : 0;

  return new ImageResponse(
    (
      <div
        style={{
          width: "1200px",
          height: "630px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "linear-gradient(135deg, #ffd84d 0%, #ffc61a 55%, #f2ae00 100%)",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Confetti dots */}
        <div style={{ position: "absolute", top: 46, left: 74, width: 28, height: 14, background: "#ff4d6d", transform: "rotate(-20deg)", display: "flex" }} />
        <div style={{ position: "absolute", top: 90, right: 110, width: 26, height: 13, background: "#00d084", transform: "rotate(24deg)", display: "flex" }} />
        <div style={{ position: "absolute", bottom: 72, left: 110, width: 28, height: 14, background: "#38bdf8", transform: "rotate(18deg)", display: "flex" }} />
        <div style={{ position: "absolute", bottom: 80, right: 90, width: 28, height: 14, background: "#a855f7", transform: "rotate(-25deg)", display: "flex" }} />
        <div style={{ position: "absolute", top: 240, left: 48, width: 24, height: 12, background: "#8c1d2c", transform: "rotate(35deg)", display: "flex" }} />
        <div style={{ position: "absolute", top: 260, right: 54, width: 24, height: 12, background: "#ffffff", transform: "rotate(-32deg)", display: "flex" }} />

        {/* You Won modal card */}
        <div
          style={{
            width: "880px",
            height: "470px",
            borderRadius: "40px",
            background: "linear-gradient(180deg, #fff6c9 0%, #ffffff 68%)",
            border: "8px solid #22110f",
            boxShadow: "0 18px 0 #22110f",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            padding: "28px 44px",
            textAlign: "center",
          }}
        >
          <div style={{ fontSize: 66, lineHeight: 1, marginBottom: 10, display: "flex" }}>🏆</div>
          <div
            style={{
              fontSize: 24,
              fontWeight: 900,
              letterSpacing: "0.14em",
              color: "#8c1d2c",
              marginBottom: 8,
              display: "flex",
            }}
          >
            CHECK UP! YOU WON!
          </div>
          <div
            style={{
              fontSize: 62,
              fontWeight: 900,
              color: "#22110f",
              lineHeight: 1.08,
              marginBottom: 18,
              display: "flex",
            }}
          >
            {rawName} takes the crown!
          </div>
          {pts > 0 && (
            <div
              style={{
                background: "#059669",
                color: "#ffffff",
                border: "4px solid #22110f",
                borderRadius: "999px",
                padding: "10px 28px",
                fontSize: 26,
                fontWeight: 900,
                marginBottom: 20,
                display: "flex",
              }}
            >
              +{pts} {pts === 1 ? "point" : "points"} on leaderboard
            </div>
          )}
          <div style={{ fontSize: 22, fontWeight: 800, color: "#5c3a34", display: "flex" }}>
            WHOT CHAMPIONS  ·  Think you can beat me?
          </div>
        </div>
      </div>
    ),
    { width: 1200, height: 630 },
  );
}
