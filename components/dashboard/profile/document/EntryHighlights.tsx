"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import AddIcon from "@mui/icons-material/Add";
import ArrowDownwardIcon from "@mui/icons-material/ArrowDownward";
import ArrowUpwardIcon from "@mui/icons-material/ArrowUpward";
import EntityMenu from "@/components/ui/EntityMenu";
import InlineEditable from "@/components/ui/InlineEditable";
import InlineAdd from "./InlineAdd";
import EvidenceChips, { type SaveResult } from "./EvidenceChips";
import {
  evidenceAfterDelete,
  evidenceAfterMove,
  evidenceFor,
  setEvidenceFor,
  type HighlightEvidence,
} from "./profileMetadata";

export interface HighlightsValue {
  highlights: string[];
  evidence: HighlightEvidence[];
}

export interface EntryHighlightsProps {
  highlights: string[];
  /** The stored evidence, kept through every change even where it is not shown. */
  evidence: HighlightEvidence[];
  /** Show the evidence chips under each highlight (sections that keep facts in metadata). */
  showEvidence: boolean;
  /** The highlights and their evidence after a change; evidence follows its highlight when one is deleted or moved. */
  onChange: (value: HighlightsValue) => SaveResult;
  /** The entry, added to the controls' accessible names: "Highlight 1 in Frontend Developer, Bloom Health". */
  ownerLabel?: string;
  disabled?: boolean;
}

const move = <T,>(list: T[], from: number, to: number): T[] => {
  const next = [...list];
  const [item] = next.splice(from, 1);
  next.splice(to, 0, item);
  return next;
};

/**
 * An entry's highlights as bullets, each edited in place, with the evidence
 * chips under it ("+ metric" and "+ skill" only while the highlight is
 * pointed at or focused, in space kept for them, and always on touch screens). Each highlight's menu moves it up or down and deletes it
 * (with the inline confirm); "Add a highlight" adds one at the end. After a
 * delete focus moves to the next highlight; after an add, back to the button.
 */
export default function EntryHighlights({
  highlights,
  evidence,
  showEvidence,
  onChange,
  ownerLabel,
  disabled = false,
}: EntryHighlightsProps) {
  const t = useTranslations("app.profile.highlights");
  // The new highlight's field: closed (null), or open with its text (a rejected add opens again with it).
  const [adding, setAdding] = useState<string | null>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const addRef = useRef<HTMLButtonElement>(null);
  // After a delete: the position whose highlight takes focus (or the add button when none is left).
  const focusAt = useRef<number | null>(null);
  const name = (text: string) => (ownerLabel ? t("owned", { text, owner: ownerLabel }) : text);

  useEffect(() => {
    if (focusAt.current === null) return;
    const items = listRef.current?.querySelectorAll<HTMLElement>(":scope > li > div > [role='button']") ?? [];
    const target = items[Math.min(focusAt.current, items.length - 1)] ?? addRef.current;
    focusAt.current = null;
    target?.focus();
  }, [highlights]);

  const remove = (index: number) =>
    onChange({ highlights: highlights.filter((_, other) => other !== index), evidence: evidenceAfterDelete(evidence, index) });

  const moveTo = (from: number, to: number) =>
    onChange({ highlights: move(highlights, from, to), evidence: evidenceAfterMove(evidence, from, to) });

  const edit = (index: number, text: string) => {
    // Cleared text deletes the highlight.
    if (text.trim() === "") return remove(index);
    return onChange({ highlights: highlights.map((other, position) => (position === index ? text : other)), evidence });
  };

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 0.5 }}>
      {highlights.length > 0 && (
        <Box component="ul" ref={listRef} sx={{ listStyle: "none", m: 0, p: 0, display: "flex", flexDirection: "column", gap: 1 }}>
          {highlights.map((highlight, index) => {
            const label = name(t("highlight", { number: index + 1 }));
            const own = evidenceFor(evidence, index);
            return (
              <Box
                component="li"
                key={index}
                sx={(theme) => ({
                  display: "grid",
                  gridTemplateColumns: "12px minmax(0, 1fr) auto",
                  columnGap: 1,
                  alignItems: "start",
                  "& .highlight-actions": { opacity: 0 },
                  "&:hover .highlight-actions, &:focus-within .highlight-actions": { opacity: 1 },
                  // "+ metric" and "+ skill" show while the highlight is pointed at or focused; an untouched one shows
                  // nothing. They keep their space, so pointing at a highlight moves nothing, and stay in the page for
                  // Tab and screen readers. On touch screens, with no pointing, they always show.
                  "& .evidence-add": { transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}` },
                  "@media (hover: hover)": { "&:not(:hover):not(:focus-within) .evidence-add": { opacity: 0 } },
                })}
              >
                <Box
                  aria-hidden
                  sx={{ width: 5, height: 5, mt: "0.6em", borderRadius: "50%", bgcolor: "text.secondary" }}
                />
                <Box sx={{ minWidth: 0 }}>
                  <InlineEditable value={highlight} onSave={(text) => edit(index, text)} label={label} variant="body2" multiline disabled={disabled} />
                  {showEvidence && (
                    <EvidenceChips
                      value={{ skills: own?.skills ?? [], metric: own?.metric }}
                      onChange={(next) => onChange({ highlights, evidence: setEvidenceFor(evidence, index, next) })}
                      highlightLabel={label}
                      disabled={disabled}
                    />
                  )}
                </Box>
                {!disabled && (
                  <Box
                    className="highlight-actions"
                    sx={(theme) => ({
                      // Adds no height: the menu button centres on the first line, so an untouched highlight is one line tall.
                      height: 0,
                      display: "flex",
                      alignItems: "center",
                      mt: `calc(${theme.typography.body2.fontSize} * ${Number(theme.typography.body2.lineHeight) / 2})`,
                      transition: `opacity ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
                      "@media (hover: none)": { opacity: 1 },
                    })}
                  >
                    <EntityMenu
                      entityName={t("entityName")}
                      label={t("moreFor", { label })}
                      actions={[
                        { label: t("moveUp"), icon: <ArrowUpwardIcon fontSize="small" />, onClick: () => void moveTo(index, index - 1), disabled: index === 0 },
                        {
                          label: t("moveDown"),
                          icon: <ArrowDownwardIcon fontSize="small" />,
                          onClick: () => void moveTo(index, index + 1),
                          disabled: index === highlights.length - 1,
                        },
                      ]}
                      onDelete={() => {
                        focusAt.current = index;
                        void remove(index);
                      }}
                    />
                  </Box>
                )}
              </Box>
            );
          })}
        </Box>
      )}
      {adding !== null && (
        <Box sx={{ display: "grid", gridTemplateColumns: "12px minmax(0, 1fr)", columnGap: 1 }}>
          <span />
          <InlineAdd
            label={name(t("new"))}
            placeholder={t("new")}
            multiline
            initialValue={adding}
            returnFocusRef={addRef}
            disabled={disabled}
            onAdd={(text) => {
              setAdding(null);
              void Promise.resolve(onChange({ highlights: [...highlights, text], evidence })).then((ok) => ok === false && setAdding(text));
            }}
            onCancel={() => setAdding(null)}
          />
        </Box>
      )}
      {!disabled && adding === null && (
        <Button
          ref={addRef}
          size="small"
          variant="text"
          color="inherit"
          startIcon={<AddIcon />}
          onClick={() => setAdding("")}
          aria-label={name(t("add"))}
          sx={{ alignSelf: "flex-start", color: "text.secondary" }}
        >
          {t("add")}
        </Button>
      )}
    </Box>
  );
}
