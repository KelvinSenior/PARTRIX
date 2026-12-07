import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";

export const alt = "Partrix: run your rental business without the chaos";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image() {
  const icon = await readFile(join(process.cwd(), "public", "brand", "partrix-icon.png"));
  const iconSrc = `data:image/png;base64,${icon.toString("base64")}`;

  const stats = [
    { label: "Active bookings", value: "9", color: "#0B1020" },
    { label: "Outstanding", value: "GHS 11,237", color: "#b45309" },
    { label: "Deliveries today", value: "3", color: "#0B1020" },
  ];
  const bars = [18, 34, 62, 44, 80, 56];

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: "linear-gradient(135deg, #F7F8FA 0%, #ecfeff 55%, #e0f2fe 100%)",
          padding: 64,
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 560 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            <div style={{ display: "flex", width: 60, height: 60, borderRadius: 16, background: "#050816", alignItems: "center", justifyContent: "center" }}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={iconSrc} width={46} height={46} alt="" />
            </div>
            <div style={{ fontSize: 34, fontWeight: 700, color: "#0B1020" }}>Partrix</div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1.05, color: "#0B1020", letterSpacing: -2 }}>Run your rental business</div>
            <div style={{ fontSize: 62, fontWeight: 700, lineHeight: 1.1, color: "#0e7490", letterSpacing: -2 }}>without the chaos.</div>
            <div style={{ marginTop: 24, fontSize: 26, lineHeight: 1.4, color: "#475569" }}>
              Bookings, stock, payments, deliveries and returns in one place.
            </div>
          </div>
          <div style={{ display: "flex", gap: 12 }}>
            {["Free to start", "Phone & computer", "Android app soon"].map((item) => (
              <div key={item} style={{ display: "flex", alignItems: "center", height: 48, padding: "0 18px", borderRadius: 999, background: "white", border: "1px solid #e2e8f0", fontSize: 20, color: "#334155" }}>
                {item}
              </div>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", flex: 1, alignItems: "center", justifyContent: "flex-end" }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 470,
              borderRadius: 24,
              background: "white",
              border: "1px solid #e2e8f0",
              boxShadow: "0 30px 60px -20px rgba(15,23,42,0.35)",
              padding: 28,
              gap: 18,
            }}
          >
            <div style={{ fontSize: 16, fontWeight: 700, letterSpacing: 2, color: "#64748b" }}>TODAY AT HARBOR EVENT RENTALS</div>
            <div style={{ display: "flex", gap: 12 }}>
              {stats.map((stat) => (
                <div key={stat.label} style={{ display: "flex", flexDirection: "column", flex: 1, borderRadius: 14, border: "1px solid #e2e8f0", padding: 14 }}>
                  <div style={{ fontSize: 14, color: "#64748b" }}>{stat.label}</div>
                  <div style={{ marginTop: 6, fontSize: 26, fontWeight: 700, color: stat.color }}>{stat.value}</div>
                </div>
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "flex-end", gap: 18, height: 150, borderRadius: 14, border: "1px solid #e2e8f0", padding: "16px 22px" }}>
              {bars.map((height, index) => (
                <div key={index} style={{ display: "flex", flex: 1, height: `${height}%`, borderRadius: "8px 8px 0 0", background: "#0891b2" }} />
              ))}
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", borderRadius: 14, background: "#ecfdf5", padding: "12px 16px" }}>
              <div style={{ fontSize: 18, color: "#065f46" }}>Payment recorded · Mobile money</div>
              <div style={{ fontSize: 18, fontWeight: 700, color: "#065f46" }}>GHS 1,500</div>
            </div>
          </div>
        </div>
      </div>
    ),
    { ...size },
  );
}
