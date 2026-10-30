"use client";

import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import Box from "@mui/material/Box";
import { useTheme, type Theme } from "@mui/material/styles";
import { REDUCED_MOTION, animate, createLoop, ignoreStop, pop, usePrefersReducedMotion, watchVisibility } from "../../motion";
import { strongLine, widgetFrameSx } from "../frame";

type CardKey = "bloom" | "ledger" | "open";
type Column = "applied" | "interview";

const CARDS: Record<CardKey, { tile: string; company: string; role: string }> = {
  bloom: { tile: "B", company: "Bloom Health Tech", role: "Junior Frontend Engineer" },
  ledger: { tile: "L", company: "Ledgerline", role: "UI Engineer" },
  open: { tile: "O", company: "OpenShelf", role: "Frontend Developer" },
};

const boardSx = (theme: Theme) => {
  const rem = theme.typography.pxToRem;
  const { radius, font } = theme.tokens;
  return {
    ...widgetFrameSx(theme),
    display: "grid",
    gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
    alignItems: "start",
    gap: 1,
    [REDUCED_MOTION]: { "& *": { animation: "none !important" } },
    "& .col": { display: "flex", flexDirection: "column", gap: 1, minWidth: 0 },
    "& .col-h": {
      display: "flex",
      justifyContent: "space-between",
      fontFamily: font.mono,
      fontWeight: 500,
      fontSize: rem(11),
      lineHeight: 1,
      letterSpacing: "0.06em",
      textTransform: "uppercase",
      color: "text.secondary",
      p: "2px 2px 6px",
      borderBottom: `1px solid ${theme.palette.divider}`,
      "& b": { color: "text.primary", fontWeight: 500 },
    },
    "& .col-b": {
      display: "flex",
      flexDirection: "column",
      gap: "6px",
      minHeight: 60,
      "&:empty::after": {
        content: '"None yet"',
        display: "grid",
        placeItems: "center",
        height: 56,
        border: `1px dashed ${strongLine(theme)}`,
        borderRadius: `${radius.sm}px`,
        fontSize: rem(11.5),
        color: "text.secondary",
      },
    },
    "& .acard": {
      display: "flex",
      gap: "7px",
      alignItems: "flex-start",
      p: "7px",
      borderRadius: `${radius.sm}px`,
      bgcolor: "background.alternate",
      border: `1px solid ${theme.palette.divider}`,
      fontSize: rem(12),
      lineHeight: 1.25,
      position: "relative",
      "& > div": { minWidth: 0 },
      "& b": { display: "block", fontWeight: 600, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
      "& .role": { display: "block", color: "text.secondary", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
    },
    "& .tile": {
      flex: "none",
      width: 22,
      height: 22,
      borderRadius: `${radius.sm}px`,
      bgcolor: "background.paper",
      border: `1px solid ${theme.palette.divider}`,
      display: "grid",
      placeItems: "center",
      fontFamily: font.display,
      fontWeight: 650,
      fontSize: rem(11),
      lineHeight: 1,
    },
    "& .flag": {
      display: "inline-block",
      mt: "5px",
      fontFamily: font.mono,
      fontWeight: 500,
      fontSize: rem(10),
      lineHeight: 1,
      p: "3px 5px",
      borderRadius: "4px",
      bgcolor: "primary.main",
      color: "primary.contrastText",
      animation: `${pop} 300ms ease-out`,
    },
  } as const;
};

/**
 * Step 3: a small applications board. Ledgerline moves to Interview, then
 * Bloom Health Tech is flagged Follow up. The board's first state shows on
 * the first paint; the loop runs only while the widget is in view.
 */
export default function BoardWidget() {
  const reduced = usePrefersReducedMotion();
  const theme = useTheme();
  const liftShadow = theme.tokens.shadow.lg;
  const [ledger, setLedger] = useState<Column>("applied");
  const [flag, setFlag] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const ledgerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (reduced || !root) {
      setLedger("applied");
      setFlag(false);
      return;
    }
    let visible = false;
    const unwatch = watchVisibility(root, 0.15, (next) => {
      visible = next;
    });
    const loop = createLoop(() => visible);
    const fade = (from: number, to: number, duration: number) => {
      const card = ledgerRef.current;
      const animation = card && animate(card, [{ opacity: from }, { opacity: to }], { duration, fill: "forwards" });
      if (animation) loop.track(animation);
    };
    const move = (to: Column, glide: boolean) => {
      const before = ledgerRef.current?.getBoundingClientRect();
      flushSync(() => setLedger(to));
      const card = ledgerRef.current;
      if (!glide || !before || !card) return;
      const after = card.getBoundingClientRect();
      const animation = animate(
        card,
        [
          { transform: `translate(${before.left - after.left}px, ${before.top - after.top}px)`, boxShadow: liftShadow },
          { transform: "none", boxShadow: "none" },
        ],
        { duration: 650, easing: "cubic-bezier(.2, .8, .2, 1)" }
      );
      if (animation) loop.track(animation);
    };
    const run = async () => {
      for (;;) {
        await loop.wait(1800);
        move("interview", true);
        await loop.wait(1300);
        setFlag(true);
        await loop.wait(2800);
        setFlag(false);
        fade(1, 0, 200);
        await loop.wait(200);
        move("applied", false);
        fade(0, 1, 300);
      }
    };
    run().catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
    };
  }, [reduced, liftShadow]);

  const card = (key: CardKey) => (
    <div key={key} className="acard" ref={key === "ledger" ? ledgerRef : undefined}>
      <span className="tile">{CARDS[key].tile}</span>
      <div>
        <b>{CARDS[key].company}</b>
        <span className="role">{CARDS[key].role}</span>
        {key === "bloom" && flag && <span className="flag">Follow up</span>}
      </div>
    </div>
  );

  const columns: { label: string; cards: CardKey[] }[] = [
    { label: "Applied", cards: ledger === "applied" ? ["bloom", "ledger"] : ["bloom"] },
    { label: "Interview", cards: ledger === "interview" ? ["open", "ledger"] : ["open"] },
    { label: "Offer", cards: [] },
  ];

  return (
    <Box ref={rootRef} aria-hidden sx={boardSx}>
      {columns.map((column) => (
        <div key={column.label} className="col">
          <div className="col-h">
            <span>{column.label}</span>
            <b>{column.cards.length}</b>
          </div>
          <div className="col-b">{column.cards.map(card)}</div>
        </div>
      ))}
    </Box>
  );
}
