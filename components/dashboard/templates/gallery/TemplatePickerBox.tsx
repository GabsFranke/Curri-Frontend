"use client";

import { Fragment, useEffect, useRef, type KeyboardEvent, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import InputAdornment from "@mui/material/InputAdornment";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { alpha, type SxProps, type Theme } from "@mui/material/styles";
import SearchIcon from "@mui/icons-material/Search";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import type { TemplateChoice, useTemplatePicker } from "./useTemplatePicker";

/** What a tile spreads on its radio element: the box owns which tile is checked and the one tab stop. */
export interface PickerTileRadio {
  ref: (element: HTMLElement | null) => void;
  role: "radio";
  "aria-checked": boolean;
  "aria-disabled"?: true;
  tabIndex: number;
  onClick: () => void;
}

/** One tile to draw. `template` is null for the Blank card (id ""). */
export interface PickerTile {
  id: string;
  template: TemplateChoice | null;
  selected: boolean;
  radio: PickerTileRadio;
  /** How many of the user's CVs use it, for a tile of "Your most used". */
  cvCount?: number;
}

/** "1 CV", "3 CVs". */
export const cvCountLabel = (count: number) => `${count} CV${count === 1 ? "" : "s"}`;

/** Skeleton tiles shown while a page loads. */
const SKELETON_TILES = 3;

export interface TemplatePickerBoxProps {
  picker: ReturnType<typeof useTemplatePicker>;
  /** The chosen template's id; "" is the Blank card. */
  value: string;
  onChange: (templateId: string) => void;
  disabled?: boolean;
  /** The radiogroup's name: the id of the element that holds it, or the text. */
  labelId?: string;
  label?: string;
  /** Adds a first, empty card (id "") before the templates. */
  blank?: boolean;
  renderTile: (tile: PickerTile) => ReactNode;
  renderSkeleton: () => ReactNode;
  /** The next page loads when the end of the list is this many px from the box's visible edge: about a row. */
  loadMargin: number;
  /** The scrolling grid: its columns, gap, padding and the height that shows it scrolls. */
  gridSx: SxProps<Theme>;
}

const headingSx = {
  gridColumn: "1 / -1",
  m: 0,
  color: "text.secondary",
  "&:not(:first-child)": { mt: 0.5 },
} as const;

/**
 * What the template pickers share: a search field, and under it a bordered
 * box that scrolls the tiles (the pinned choice, "Your most used", "More
 * templates", or a search's results) and asks for the next page as its end
 * comes near. The tiles are one radiogroup with one tab stop; arrow keys, Home
 * and End move the choice through every tile in order, Blank first. Each place
 * draws its own tiles (`renderTile`) on the radio props the box gives them.
 */
export default function TemplatePickerBox({
  picker,
  value,
  onChange,
  disabled = false,
  labelId,
  label,
  blank = false,
  renderTile,
  renderSkeleton,
  loadMargin,
  gridSx,
}: TemplatePickerBoxProps) {
  const radios = useRef<Array<HTMLElement | null>>([]);
  const scrollRef = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const loadMoreRef = useRef(picker.loadMore);
  useEffect(() => {
    loadMoreRef.current = picker.loadMore;
  });

  // The ids in order: "" is the Blank card.
  const ids = [...(blank ? [""] : []), ...picker.templates.map((template) => template.id)];
  const selectedIndex = ids.indexOf(value);
  const offset = blank ? 1 : 0;

  const watching = picker.hasMore && !picker.loadingPage && !picker.pageFailed;
  useEffect(() => {
    const sentinel = sentinelRef.current;
    if (!watching || !sentinel || typeof IntersectionObserver === "undefined") return;
    // The scroll box is the root: a null root would not see this box's own scroll.
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) loadMoreRef.current();
      },
      { root: scrollRef.current, rootMargin: `${loadMargin}px 0px` }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [watching, loadMargin, picker.templates.length]);

  // A choice made outside the box (Browse all, a link to a template) can sit below the rows in view:
  // the box scrolls to it. Only the box scrolls, never the page.
  useEffect(() => {
    const box = scrollRef.current;
    const element = radios.current[selectedIndex];
    if (!box || !element) return;
    const boxRect = box.getBoundingClientRect();
    const rect = element.getBoundingClientRect();
    if (rect.top < boxRect.top) box.scrollTop -= boxRect.top - rect.top + 8;
    else if (rect.bottom > boxRect.bottom) box.scrollTop += rect.bottom - boxRect.bottom + 8;
  }, [value, selectedIndex]);

  const handleKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (disabled || ids.length === 0) return;
    const focused = radios.current.indexOf((event.target as HTMLElement).closest<HTMLElement>('[role="radio"]'));
    const from = focused >= 0 ? focused : Math.max(selectedIndex, 0);
    const moves: Record<string, number> = {
      ArrowRight: from + 1,
      ArrowDown: from + 1,
      ArrowLeft: from - 1,
      ArrowUp: from - 1,
      Home: 0,
      End: ids.length - 1,
    };
    if (!(event.key in moves)) return;
    event.preventDefault();
    const next = (moves[event.key] + ids.length) % ids.length;
    onChange(ids[next]);
    radios.current[next]?.focus();
  };

  const tile = (template: TemplateChoice | null, index: number) => {
    const id = template?.id ?? "";
    const selected = index === selectedIndex;
    return (
      <Fragment key={id || "blank"}>
        {renderTile({
          id,
          template,
          selected,
          cvCount: picker.cvCounts[id],
          radio: {
            ref: (element) => {
              radios.current[index] = element;
            },
            role: "radio",
            "aria-checked": selected,
            "aria-disabled": disabled || undefined,
            tabIndex: (selectedIndex === -1 ? index === 0 : selected) && !disabled ? 0 : -1,
            onClick: () => {
              if (!disabled) onChange(id);
            },
          },
        })}
      </Fragment>
    );
  };

  const heading = (key: string, text: string) => (
    <Typography key={key} variant="eyebrow" component="h3" sx={headingSx}>
      {text}
    </Typography>
  );
  const secondHeadingAt = picker.lead.length + picker.mostUsed.length;
  const tiles = picker.templates.flatMap((template, i) => [
    ...(picker.sections && i === picker.lead.length ? [heading("most-used", "Your most used")] : []),
    ...(picker.sections && i === secondHeadingAt ? [heading("more", "More templates")] : []),
    tile(template, i + offset),
  ]);

  const noMatch = picker.search !== "" && picker.templates.length === 0 && !picker.loadingPage && !picker.pageFailed;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1 }}>
      <TextField
        size="small"
        type="search"
        placeholder="Search templates"
        value={picker.query}
        disabled={disabled}
        onChange={(event) => picker.setQuery(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Escape" && picker.query) {
            event.stopPropagation();
            picker.setQuery("");
          }
        }}
        slotProps={{
          htmlInput: { "aria-label": "Search templates" },
          input: {
            startAdornment: (
              <InputAdornment position="start">
                <SearchIcon fontSize="small" />
              </InputAdornment>
            ),
          },
        }}
        sx={(theme) => ({ "& .MuiInputBase-root": { borderRadius: `${theme.tokens.radius.md}px` } })}
      />
      <Box
        sx={(theme) => ({
          border: 1,
          borderColor: "divider",
          borderRadius: `${theme.tokens.radius.sm}px`,
          overflow: "hidden",
          containerType: "inline-size",
        })}
      >
        <Box
          ref={scrollRef}
          role="radiogroup"
          aria-labelledby={labelId}
          aria-label={labelId ? undefined : label}
          onKeyDown={handleKeyDown}
          sx={[
            { display: "grid", overflowY: "auto", overscrollBehavior: "contain" },
            thinScrollbarSx,
            // Scroll shadows: an edge shades only while more rows are past it (the "local"
            // covers travel with the rows and hide each shadow at its end of the list).
            (theme) => {
              const paper = theme.palette.background.paper;
              const shade = alpha(theme.palette.text.primary, 0.25);
              return {
                background: [
                  `linear-gradient(${paper}, ${alpha(paper, 0)}) top / 100% 16px no-repeat local`,
                  `linear-gradient(${alpha(paper, 0)}, ${paper}) bottom / 100% 16px no-repeat local`,
                  `radial-gradient(farthest-side at 50% 0, ${shade}, transparent) top / 100% 10px no-repeat scroll`,
                  `radial-gradient(farthest-side at 50% 100%, ${shade}, transparent) bottom / 100% 10px no-repeat scroll`,
                  paper,
                ].join(", "),
              };
            },
            ...(Array.isArray(gridSx) ? gridSx : [gridSx]),
          ]}
        >
          {blank && tile(null, 0)}
          {tiles}
          {noMatch && (
            <Typography variant="body2" role="status" sx={{ gridColumn: "1 / -1", color: "text.secondary", py: 1 }}>
              No template matches &quot;{picker.search}&quot;.
            </Typography>
          )}
          {picker.loadingPage &&
            Array.from({ length: SKELETON_TILES }, (_, i) => (
              <Fragment key={`skeleton-${i}`}>{renderSkeleton()}</Fragment>
            ))}
          {picker.pageFailed && (
            <Box sx={{ gridColumn: "1 / -1", display: "flex", alignItems: "center", justifyContent: "center", gap: 1 }}>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Could not load templates.
              </Typography>
              <Button size="small" variant="text" onClick={picker.retry}>
                Retry
              </Button>
            </Box>
          )}
          {watching && <Box ref={sentinelRef} aria-hidden sx={{ gridColumn: "1 / -1", height: "1px" }} />}
        </Box>
      </Box>
    </Box>
  );
}
