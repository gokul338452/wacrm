import { ImageResponse } from "next/og";

// Replaces the default Next.js favicon with the QuickEnrol brand mark —
// round blue "Q" — matching the logo in
// `src/components/brand/quickenrol-logo.tsx`. Next.js renders
// this at build time and auto-injects <link rel="icon"> into <head>.
//
// This route takes precedence over src/app/favicon.ico, which is the
// Next.js default and can stay on disk harmlessly (or be removed).

export const runtime = "edge";
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#2563eb", // QuickEnrol blue
          borderRadius: "50%",
          color: "#ffffff",
          fontSize: 22,
          fontWeight: 800,
        }}
      >
        Q
      </div>
    ),
    { ...size },
  );
}
