"use client";

import { useEffect, useId, useRef, useState, type KeyboardEvent } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import { focusRing } from "@/components/public";
import { REDUCED_MOTION, createLoop, ignoreStop, inBlur, usePrefersReducedMotion, watchVisibility } from "../motion";
import { CV_SERIF } from "../paper";
import { strongLine, widgetFrameSx } from "./frame";

type View = "before" | "changes" | "after";

const VIEWS: View[] = ["before", "changes", "after"];

/** The company the sample line was matched for. */
const COMPANY = "Bloom Health Tech";

/** The views the widget steps through on its own, every three seconds. */
const AUTO_ORDER: View[] = ["after", "before", "changes"];

const diffSx = (theme: Theme) => {
  const rem = theme.typography.pxToRem;
  const { radius, font } = theme.tokens;
  const line2 = strongLine(theme);
  return {
    ...widgetFrameSx(theme),
    display: "flex",
    flexDirection: "column",
    [REDUCED_MOTION]: { "& *": { animation: "none !important" } },
    "& [role=tablist]": {
      display: "inline-flex",
      alignSelf: "flex-start",
      gap: "2px",
      p: "3px",
      borderRadius: `${radius.md}px`,
      bgcolor: "background.default",
      border: `1px solid ${theme.palette.divider}`,
    },
    "& [role=tab]": {
      border: 0,
      bgcolor: "transparent",
      color: "text.secondary",
      fontFamily: font.body,
      fontWeight: 500,
      fontSize: rem(12.5),
      p: "6px 10px",
      minHeight: 30,
      borderRadius: `${radius.sm}px`,
      cursor: "pointer",
      "&[aria-selected=true]": { bgcolor: "background.alternate", color: "text.primary", boxShadow: `0 0 0 1px ${line2}` },
      "&:focus-visible": focusRing(theme),
    },
    "& [role=tabpanel]": {
      mt: 2,
      fontFamily: CV_SERIF,
      fontSize: rem(16.3),
      lineHeight: 1.55,
      minHeight: "5.2em",
      borderRadius: `${radius.sm}px`,
      "&:focus-visible": focusRing(theme),
    },
    // The text, not the focusable panel, is replaced on each step, so focus stays on the panel.
    "& .diff": { display: "block", animation: `${inBlur} 500ms ease-out` },
    "& del": {
      color: "error.text",
      bgcolor: "error.soft",
      textDecorationThickness: "1px",
      borderRadius: `${radius.sm / 2}px`,
      px: "2px",
    },
    "& ins": {
      textDecoration: "none",
      bgcolor: "primary.soft",
      boxShadow: `inset 0 -1px 0 ${theme.palette.primary.line}`,
      borderRadius: `${radius.sm / 2}px`,
      px: "2px",
    },
    "& .meta": {
      mt: "auto",
      pt: 1,
      display: "flex",
      flexWrap: "wrap",
      gap: "6px",
      alignItems: "center",
      fontSize: rem(12),
      color: "text.secondary",
    },
    "& .tag": {
      fontFamily: font.mono,
      fontWeight: 500,
      fontSize: rem(11),
      p: "3px 7px",
      borderRadius: `${radius.sm}px`,
      border: `1px solid ${line2}`,
      color: "text.primary",
    },
  } as const;
};

/**
 * Step 2: one CV line before and after tailoring, its edits shown as
 * tracked changes, in three keyboard-accessible tabs. It steps through
 * the tabs on its own while in view and neither hovered nor focused,
 * until the visitor picks one.
 */
export default function DiffWidget() {
  const t = useTranslations("marketing");
  const reduced = usePrefersReducedMotion();
  const [view, setView] = useState<View>("changes");
  const [auto, setAuto] = useState(true);
  const rootRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<View, HTMLButtonElement | null>>>({});
  const id = useId();

  useEffect(() => {
    const root = rootRef.current;
    if (reduced || !auto || !root) return;
    let visible = false;
    const unwatch = watchVisibility(root, 0.15, (next) => {
      visible = next;
    });
    // Held while the pointer is over it or focus is in it, so nothing moves under the visitor.
    const loop = createLoop(() => visible && !root.matches(":hover, :focus-within"));
    const run = async () => {
      for (let step = 0; ; step += 1) {
        await loop.wait(3000);
        setView(AUTO_ORDER[step % AUTO_ORDER.length]);
      }
    };
    run().catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
    };
  }, [reduced, auto]);

  const choose = (next: View, focus = false) => {
    setAuto(false);
    setView(next);
    if (focus) tabRefs.current[next]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    const index = VIEWS.indexOf(view);
    const moves: Record<string, number> = {
      ArrowRight: (index + 1) % VIEWS.length,
      ArrowLeft: (index - 1 + VIEWS.length) % VIEWS.length,
      Home: 0,
      End: VIEWS.length - 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    choose(VIEWS[moves[event.key]], true);
  };

  return (
    <Box ref={rootRef} sx={diffSx}>
      <div role="tablist" aria-label={t("landing.widgets.diff.tabsLabel")}>
        {VIEWS.map((tab) => (
          <button
            key={tab}
            ref={(element) => {
              tabRefs.current[tab] = element;
            }}
            type="button"
            role="tab"
            id={`${id}-${tab}`}
            aria-selected={tab === view}
            aria-controls={`${id}-panel`}
            tabIndex={tab === view ? 0 : -1}
            onClick={() => choose(tab)}
            onKeyDown={handleKeyDown}
          >
            {t(`landing.widgets.diff.tabs.${tab}`)}
          </button>
        ))}
      </div>
      <p role="tabpanel" id={`${id}-panel`} aria-labelledby={`${id}-${view}`} tabIndex={0}>
        <span key={view} className="diff">
          {t.rich(`landing.widgets.diff.${view}`, { del: (chunks) => <del>{chunks}</del>, ins: (chunks) => <ins>{chunks}</ins> })}
        </span>
      </p>
      <div className="meta">
        {t.rich("landing.widgets.diff.matched", { company: COMPANY, tag: (chunks) => <span className="tag">{chunks}</span> })}
      </div>
    </Box>
  );
}
