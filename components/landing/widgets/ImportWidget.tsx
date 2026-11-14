"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import type { Theme } from "@mui/material/styles";
import { REDUCED_MOTION, animate, createLoop, ignoreStop, pop, usePrefersReducedMotion, watchVisibility } from "../motion";
import { widgetFrameSx } from "./frame";

/** The sample profile's labels and values (the person, her skills and her city are names and stay as they are). */
type Fields = (readonly [label: string, value: string])[];

interface ImportState {
  /** Characters shown of each field. */
  typed: number[];
  chips: number;
  foot: boolean;
  /** Chips pop in while the loop fills them, not on the first paint. */
  popChips: boolean;
}

const filled = (fields: Fields, skills: string[]): ImportState => ({
  typed: fields.map(([, value]) => value.length),
  chips: skills.length,
  foot: true,
  popChips: false,
});

const importSx = (theme: Theme) => {
  const rem = theme.typography.pxToRem;
  const { radius, font, motion } = theme.tokens;
  return {
    ...widgetFrameSx(theme),
    display: "flex",
    flexDirection: "column",
    [REDUCED_MOTION]: { "& *": { animation: "none !important", transition: "none !important" } },
    "& .pdf": {
      display: "flex",
      alignItems: "center",
      gap: "10px",
      p: "8px 10px",
      border: `1px solid ${theme.palette.divider}`,
      borderRadius: `${radius.md}px`,
      bgcolor: "background.alternate",
      fontSize: rem(13),
      lineHeight: 1.4,
      "& svg": { width: 22, height: 22, flex: "none", fill: "none", stroke: theme.palette.primary.text, strokeWidth: 1.6 },
      "& b": { display: "block", fontWeight: 600 },
      "& span": { color: "text.secondary", fontFamily: font.mono, fontSize: rem(11) },
    },
    "& dl": { m: "14px 0 0", display: "grid", gap: "6px" },
    "& dl > div": {
      display: "grid",
      gridTemplateColumns: "72px minmax(0, 1fr)",
      gap: "10px",
      alignItems: "center",
      fontSize: rem(13),
      lineHeight: 1.35,
    },
    "& dt": { color: "text.secondary", fontSize: rem(12) },
    "& dd": {
      m: 0,
      minHeight: 24,
      p: "3px 8px",
      borderRadius: `${radius.sm}px`,
      bgcolor: "background.default",
      border: `1px solid ${theme.palette.divider}`,
      whiteSpace: "nowrap",
      overflow: "hidden",
      textOverflow: "ellipsis",
    },
    "& dd.chips": {
      display: "flex",
      flexWrap: "wrap",
      gap: 0.5,
      bgcolor: "transparent",
      border: 0,
      p: 0,
      whiteSpace: "normal",
    },
    "& .chip": {
      fontSize: rem(11.5),
      p: "2px 7px",
      borderRadius: `${radius.sm}px`,
      bgcolor: "primary.soft",
      border: `1px solid ${theme.palette.primary.line}`,
      "&.pop": { animation: `${pop} 300ms ease-out` },
    },
    "& .foot": {
      mt: "auto",
      pt: 1,
      fontFamily: font.mono,
      fontSize: rem(11.5),
      color: "text.secondary",
      transition: `opacity ${motion.slow}ms`,
    },
  } as const;
};

/**
 * Step 1: a PDF drops in and its fields fill a profile, letter by letter,
 * then the skills. The filled profile shows on the first paint; the loop
 * runs only while the widget is in view.
 */
export default function ImportWidget() {
  const t = useTranslations("marketing");
  const fields: Fields = [
    [t("landing.widgets.import.fields.name"), "Maya Patel"],
    [t("landing.widgets.import.fields.headline"), t("landing.widgets.import.headline")],
    [t("landing.widgets.import.fields.location"), "Brooklyn, NY"],
  ];
  const skills = ["React", "TypeScript", "Figma", t("landing.widgets.import.moreSkills")];
  // The loop reads the sample through this, so a new translator never restarts it.
  const sampleRef = useRef({ fields, skills });
  sampleRef.current = { fields, skills };
  const reduced = usePrefersReducedMotion();
  const [state, setState] = useState<ImportState>(() => filled(fields, skills));
  const rootRef = useRef<HTMLDivElement>(null);
  const pdfRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (reduced) {
      setState(filled(sampleRef.current.fields, sampleRef.current.skills));
      return;
    }
    const root = rootRef.current;
    const pdf = pdfRef.current;
    if (!root || !pdf) return;
    let visible = false;
    const unwatch = watchVisibility(root, 0.15, (next) => {
      visible = next;
    });
    const loop = createLoop(() => visible);
    const run = async () => {
      for (;;) {
        await loop.wait(2800);
        const { fields: sampleFields, skills: sampleSkills } = sampleRef.current;
        setState({ typed: sampleFields.map(() => 0), chips: 0, foot: false, popChips: true });
        const drop = animate(pdf, [{ transform: "translateY(-70px)", opacity: 0 }, { transform: "none", opacity: 1 }], {
          duration: 600,
          easing: "cubic-bezier(.2, .8, .2, 1)",
        });
        if (drop) loop.track(drop);
        await loop.wait(800);
        for (let field = 0; field < sampleFields.length; field += 1) {
          for (let shown = 1; shown <= sampleFields[field][1].length; shown += 1) {
            setState((current) => ({ ...current, typed: current.typed.map((n, i) => (i === field ? shown : n)) }));
            await loop.wait(24);
          }
          await loop.wait(120);
        }
        for (let chips = 1; chips <= sampleSkills.length; chips += 1) {
          setState((current) => ({ ...current, chips }));
          await loop.wait(110);
        }
        setState((current) => ({ ...current, foot: true }));
      }
    };
    run().catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
    };
  }, [reduced]);

  return (
    <Box ref={rootRef} aria-hidden sx={importSx}>
      <div ref={pdfRef} className="pdf">
        <svg viewBox="0 0 24 24">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M9 14h6M9 17h4" />
        </svg>
        <div>
          <b>Maya_Patel_CV.pdf</b>
          <span>{t("landing.widgets.import.fileSize", { size: 143.7 })}</span>
        </div>
      </div>
      <dl>
        {fields.map(([label, value], index) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value.slice(0, state.typed[index])}</dd>
          </div>
        ))}
        <div>
          <dt>{t("landing.widgets.import.fields.skills")}</dt>
          <dd className="chips">
            {skills.slice(0, state.chips).map((skill) => (
              <span key={skill} className={state.popChips ? "chip pop" : "chip"}>
                {skill}
              </span>
            ))}
          </dd>
        </div>
      </dl>
      <div className="foot" style={{ opacity: state.foot ? 1 : 0 }}>
        {t("landing.widgets.import.found")}
      </div>
    </Box>
  );
}
