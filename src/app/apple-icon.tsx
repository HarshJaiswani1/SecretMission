import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Home-screen icon for iOS: the incognito agent (hat + glasses) on the app's dark background.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#0c0a09" }}>
        <svg width="132" height="132" viewBox="0 0 48 48" fill="#fbbf24">
          <path d="M12.5 21 15 9.2c.4-1.9 2.4-3 4.2-2.3l4.8 1.8 4.8-1.8c1.8-.7 3.8.4 4.2 2.3L35.5 21Z" />
          <path d="M13.6 17.2h20.8l.6 2.8H13Z" fill="#0c0a09" opacity="0.45" />
          <rect x="3" y="20.5" width="42" height="4.5" rx="2.25" />
          <circle cx="15" cy="34.5" r="6.2" fill="none" stroke="#fbbf24" strokeWidth="3.2" />
          <circle cx="33" cy="34.5" r="6.2" fill="none" stroke="#fbbf24" strokeWidth="3.2" />
          <path d="M21 33.4c2-1.6 4-1.6 6 0" fill="none" stroke="#fbbf24" strokeWidth="3" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  );
}
