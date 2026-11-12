/* eslint-disable design/raw-values-in-sx -- an image drawn by next/og: it has no theme or typography variants, so sizes are literal. */
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { defaultTheme } from "@/styles/theme";

/** The share image's size, as Open Graph cards want it. */
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const SITE_NAME = "Curri";
const DOMAIN = "curri-ai.com";

// The generator reads static TTFs (no woff2, no variable fonts), kept in public so the production image has them.
const FONT_DIR = join(process.cwd(), "public", "fonts", "og");
const fonts = Promise.all([
  readFile(join(FONT_DIR, "BricolageGrotesque-SemiBold.ttf")),
  readFile(join(FONT_DIR, "GeistMono-Medium.ttf")),
]);

// The generator takes literal strings: these are the default dark theme's.
const { palette } = defaultTheme;
const colors = {
  ground: palette.background.default,
  title: palette.text.primary,
  muted: palette.text.secondary,
  accent: palette.primary.text,
  mark: palette.primary.main,
  markInk: palette.primary.contrastText,
  glow: palette.primary.soft,
};

const DISPLAY = "Bricolage Grotesque";
const MONO = "Geist Mono";
const PADDING = 72;

/** The title's font size: 72px, smaller as it gets longer so it stays within three lines. */
export function titleSize(title: string): number {
  if (title.length <= 60) return 72;
  if (title.length <= 90) return 60;
  return 52;
}

/** A page's share image: the mark and name, a label over a large title, and the domain, on the dark theme's ground. */
export async function shareImage({ label, title }: { label: string; title: string }): Promise<ImageResponse> {
  const [display, mono] = await fonts;
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: PADDING,
          background: `radial-gradient(ellipse 60% 120% at 85% 100%, ${colors.glow}, transparent 70%), ${colors.ground}`,
        }}
      >
        <div style={{ display: "flex", alignItems: "center" }}>
          <div
            style={{
              width: 56,
              height: 56,
              borderRadius: 28,
              background: colors.mark,
              color: colors.markInk,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontFamily: DISPLAY,
              fontSize: 34,
            }}
          >
            C
          </div>
          <div style={{ marginLeft: 16, fontFamily: DISPLAY, fontSize: 40, color: colors.title }}>{SITE_NAME}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div
            style={{
              fontFamily: MONO,
              fontSize: 26,
              letterSpacing: "0.13em",
              textTransform: "uppercase",
              color: colors.accent,
              marginBottom: 28,
            }}
          >
            {label}
          </div>
          <div
            style={{
              fontFamily: DISPLAY,
              fontSize: titleSize(title),
              lineHeight: 1.1,
              letterSpacing: "-0.02em",
              color: colors.title,
              lineClamp: 3,
            }}
          >
            {title}
          </div>
        </div>
        <div style={{ fontFamily: MONO, fontSize: 26, color: colors.muted }}>{DOMAIN}</div>
      </div>
    ),
    {
      ...size,
      fonts: [
        { name: DISPLAY, data: display, weight: 600, style: "normal" },
        { name: MONO, data: mono, weight: 500, style: "normal" },
      ],
    }
  );
}
