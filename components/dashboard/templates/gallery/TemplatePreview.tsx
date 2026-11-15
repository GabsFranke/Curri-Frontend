"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Dialog from "@mui/material/Dialog";
import Divider from "@mui/material/Divider";
import IconButton from "@mui/material/IconButton";
import Tooltip from "@mui/material/Tooltip";
import Typography from "@mui/material/Typography";
import { alpha, useTheme } from "@mui/material/styles";
import useMediaQuery from "@mui/material/useMediaQuery";
import ChevronLeftIcon from "@mui/icons-material/ChevronLeft";
import ChevronRightIcon from "@mui/icons-material/ChevronRight";
import CloseIcon from "@mui/icons-material/Close";
import { jobsPaperSx, thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { REDUCED_MOTION, fadeIn } from "@/lib/motion";
import { useTemplates } from "@/hooks/useTemplates";
import type { TemplateSort } from "@/store/templateGalleryStore";
import type { TemplateListItem } from "@/types/style.types";
import { PAGES_SHOWN, PREVIEW_PAGE_SIZE, templateTags } from "./templateGalleryUtils";
import TemplateSheet from "./TemplateSheet";

/** The dialog never grows past this; a shorter window makes it, and the pages in it, smaller. */
const DIALOG_MAX_HEIGHT_PX = 880;

/** A4, both pages side by side: what one unit of the dialog's height asks for in width. */
const TWO_PAGES_RATIO = (2 * 210) / 297;

/**
 * The list a preview walks: the group, search, filters and sort a card was
 * clicked in, and how many templates it holds. `before` is a list that comes
 * first in it (Your templates ahead of everything); `total` counts both.
 */
export interface PreviewList {
  group?: string;
  q?: string;
  sort?: TemplateSort;
  photo?: boolean;
  styleIds?: string[];
  total: number;
  before?: { group: string; total: number };
}

export interface TemplatePreviewProps {
  /** The list to walk; null closes the dialog. */
  list: PreviewList | null;
  /** A plain list, whole, to walk instead of fetching `list` from the templates API (the public page); `list.total` should be its length. */
  items?: TemplateListItem[];
  /** Position of the shown template in the list, from 0. */
  index: number;
  /** The template that was clicked, for the index it was clicked at: shown until its page is loaded; null once the preview steps. */
  opened: TemplateListItem | null;
  onIndexChange: (index: number) => void;
  /** The bar's buttons: secondary ones, then the one primary. */
  actions: (template: TemplateListItem) => React.ReactNode;
  onClose: () => void;
}

/** The template at `index` of the list, from the page that holds it (fetched on demand); null while it loads or when its page failed. */
function useListedTemplate(
  list: PreviewList | null,
  index: number,
  items?: TemplateListItem[]
): { template: TemplateListItem | null; failed: boolean } {
  const inList = list !== null && index >= 0 && index < list.total;
  // The index is in the leading list (Your templates) or after it, in the list itself.
  const leading = list?.before !== undefined && index < list.before.total;
  const at = Math.max(leading ? index : index - (list?.before?.total ?? 0), 0);
  const { templates, error } = useTemplates(
    {
      group: leading ? list?.before?.group : list?.group,
      q: list?.q,
      sort: list?.sort,
      photo: list?.photo,
      styleIds: list?.styleIds,
      page: Math.floor(at / PREVIEW_PAGE_SIZE) + 1,
      limit: PREVIEW_PAGE_SIZE,
    },
    inList && !items
  );
  if (items) return { template: inList ? (items[index] ?? null) : null, failed: false };
  const template = inList ? (templates[at % PREVIEW_PAGE_SIZE] ?? null) : null;
  return { template, failed: Boolean(error) && !template };
}

/** The images of a template's sheets: its first pages, or its card image before the pages exist. */
const sheetUrls = (template: TemplateListItem): string[] =>
  template.previewPageUrls.length > 0
    ? template.previewPageUrls.slice(0, PAGES_SHOWN)
    : template.thumbnailUrl
      ? [template.thumbnailUrl]
      : [];

/** Previous or Next, with its tooltip; a span keeps the tooltip working while the button is disabled. */
function StepButton({ label, disabled, onClick, icon }: { label: string; disabled: boolean; onClick: () => void; icon: React.ReactNode }) {
  return (
    <Tooltip title={label}>
      <Box component="span" sx={{ display: "inline-flex" }}>
        <IconButton size="small" aria-label={label} disabled={disabled} onClick={onClick} sx={{ color: "text.secondary" }}>
          {icon}
        </IconButton>
      </Box>
    </Tooltip>
  );
}

/**
 * A template large, on a sample CV. Its first two pages fit the dialog with
 * nothing to scroll; on a phone they stack, and the second is below the fold.
 * The name, Previous and Next and the actions sit in a floating bar over the
 * bottom, the same bar as a collection's bulk bar, in the translucent paper a
 * `JobCard` overlay uses. Pointing at it or moving focus into it makes it
 * opaque and opens the description; without hover (a phone) it stays open.
 * The left and right arrow keys step too.
 */
export default function TemplatePreview({ list, items, index, opened, onIndexChange, actions, onClose }: TemplatePreviewProps) {
  const t = useTranslations("cv.templatePreview");
  const tGallery = useTranslations("cv.templateGallery");
  const theme = useTheme();
  const phone = useMediaQuery(theme.breakpoints.down("sm"));
  const id = useId();
  const titleId = `${id}-title`;
  const descriptionId = `${id}-description`;
  const { template: loaded, failed } = useListedTemplate(list, index, items);
  const previousItem = useListedTemplate(list, index - 1, items).template;
  const nextItem = useListedTemplate(list, index + 1, items).template;
  // Stays while the dialog fades out, and while a page not loaded yet is on its way.
  const shown = useRef<{ template: TemplateListItem; total: number } | null>(null);
  // The clicked template is what the first view shows, even when the list has since changed under it
  // (a duplicate, a delete); once the preview steps, the template at the index is.
  const template = opened ?? loaded;
  if (template && list) shown.current = { template, total: list.total };
  const current = shown.current?.template ?? null;
  // The index moved to a template that is not loaded: the pages and name are the last one's, and nothing acts on it.
  const pending = list !== null && !template;
  const total = list?.total ?? shown.current?.total ?? 0;
  // Once the preview has stepped, the pages of the template it lands on fade in.
  const [stepped, setStepped] = useState(false);
  if (list === null && stepped) setStepped(false);
  const step = (to: number) => {
    setStepped(true);
    onIndexChange(to);
  };

  const previous = index > 0 ? index - 1 : null;
  const next = index < total - 1 ? index + 1 : null;

  // The next step's pages are already there when it is taken.
  useEffect(() => {
    if (!list) return;
    for (const neighbour of [previousItem, nextItem]) {
      if (!neighbour) continue;
      for (const src of sheetUrls(neighbour)) {
        new Image().src = src;
      }
    }
  }, [list, previousItem, nextItem]);

  const handleKeyDown = (event: React.KeyboardEvent) => {
    if (event.key === "ArrowLeft" && previous !== null) step(previous);
    if (event.key === "ArrowRight" && next !== null) step(next);
  };

  const dialogHeight = `min(${DIALOG_MAX_HEIGHT_PX}px, 100vh - ${theme.spacing(4)})`;
  // The padding and the gap the two pages share the dialog with.
  const chrome = theme.spacing(4);
  const gap = theme.spacing(2);

  return (
    <Dialog
      open={list !== null}
      onClose={onClose}
      onKeyDown={handleKeyDown}
      fullWidth
      maxWidth={false}
      fullScreen={phone}
      aria-labelledby={titleId}
      aria-describedby={descriptionId}
      sx={{
        "& .MuiDialog-paper": {
          ...jobsPaperSx,
          position: "relative",
          m: 2,
          width: "100%",
          maxWidth: `calc((${dialogHeight} - ${chrome}) * ${TWO_PAGES_RATIO} + ${gap} + ${chrome})`,
          height: "100%",
          maxHeight: dialogHeight,
          overflow: "hidden",
          bgcolor: "background.default",
          borderRadius: `${theme.tokens.radius.xl}px`,
          boxShadow: theme.tokens.shadow.lg,
        },
        "& .MuiDialog-paperFullScreen": { m: 0, maxWidth: "none", maxHeight: "none", border: 0, borderRadius: 0 },
      }}
    >
      {current && (
        <>
          <Box
            sx={[
              {
                height: "100%",
                boxSizing: "border-box",
                p: 2,
                // A phone stacks the pages and scrolls, past the bar; otherwise they fit.
                pb: { xs: 26, sm: 2 },
                overflowY: { xs: "auto", sm: "hidden" },
              },
              thinScrollbarSx,
            ]}
          >
            <Box
              sx={{
                height: { sm: "100%" },
                containerType: { sm: "size" },
                display: "flex",
                flexDirection: { xs: "column", sm: "row" },
                justifyContent: "center",
                alignItems: "center",
                gap: 2,
              }}
            >
              {/* Before its page images exist a template shows its card image, or a blank page. */}
              {(sheetUrls(current).length > 0 ? sheetUrls(current) : [null]).map((src, pageIndex) => (
                <TemplateSheet
                  key={`${current.id}:${src ?? "blank"}`}
                  src={src}
                  alt={t("pageAlt", { name: current.name, page: pageIndex + 1 })}
                  sx={[
                    {
                      flex: "none",
                      opacity: pending ? 0.4 : 1,
                      width: { xs: "100%", sm: `min((100cqw - ${gap}) / 2, 100cqh * 210 / 297)` },
                      boxShadow: theme.tokens.shadow.md,
                    },
                    // Stepping to another template fades its pages in; the first opening is the dialog's own fade.
                    stepped && fadeIn,
                  ]}
                />
              ))}
            </Box>
          </Box>

          <Box
            role="group"
            aria-label={t("details")}
            sx={{
              position: "absolute",
              left: "50%",
              bottom: 12,
              transform: "translateX(-50%)",
              zIndex: 1,
              boxSizing: "border-box",
              width: `min(860px, calc(100% - ${theme.spacing(3)}))`,
              py: 1,
              pl: 1,
              pr: 1.25,
              borderRadius: `${theme.tokens.radius.lg - 2}px`,
              border: 1,
              borderColor: "divider",
              bgcolor: alpha(theme.palette.background.paper, 0.8),
              backdropFilter: "blur(3px)",
              boxShadow: theme.tokens.shadow.lg,
              typography: "body2",
              transition: `background-color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}, border-color ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
              "& .preview-details": {
                display: "grid",
                gridTemplateRows: "0fr",
                opacity: 0,
                transition: `grid-template-rows ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}, opacity ${theme.tokens.motion.slow}ms ${theme.tokens.motion.easing}`,
              },
              "&:hover, &:focus-within": {
                bgcolor: "background.paper",
                borderColor: theme.palette.primary.line,
                "& .preview-details": { gridTemplateRows: "1fr", opacity: 1 },
              },
              "@media (hover: none)": {
                bgcolor: "background.paper",
                "& .preview-details": { gridTemplateRows: "1fr", opacity: 1 },
              },
              [REDUCED_MOTION]: { transition: "none", "& .preview-details": { transition: "none" } },
            }}
          >
            <Box sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: { xs: "wrap", sm: "nowrap" } }}>
              <Box sx={{ display: "flex", alignItems: "center", order: { xs: 2, sm: 0 }, flexShrink: 0 }}>
                <StepButton
                  label={t("previous")}
                  disabled={previous === null}
                  onClick={() => previous !== null && step(previous)}
                  icon={<ChevronLeftIcon fontSize="small" />}
                />
                {total > 0 && (
                  <Typography
                    variant="caption"
                    component="span"
                    aria-live="polite"
                    sx={{ fontFamily: theme.tokens.font.mono, color: "text.secondary", whiteSpace: "nowrap", px: 0.25 }}
                  >
                    {t("position", { index: index + 1, total })}
                  </Typography>
                )}
                <StepButton
                  label={t("next")}
                  disabled={next === null}
                  onClick={() => next !== null && step(next)}
                  icon={<ChevronRightIcon fontSize="small" />}
                />
              </Box>
              <Divider orientation="vertical" flexItem sx={{ my: 0.5, display: { xs: "none", sm: "block" } }} />
              <Box
                sx={{
                  flex: { xs: "1 1 calc(100% - 44px)", sm: "1 1 auto" },
                  order: { xs: 0, sm: 0 },
                  minWidth: 0,
                  display: "flex",
                  alignItems: "baseline",
                  gap: 0.75,
                  pl: { xs: 1, sm: 0.5 },
                }}
              >
                <Typography
                  id={titleId}
                  variant="body1"
                  component="h2"
                  sx={{ fontWeight: 600, flexShrink: 0, maxWidth: "70%", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {current.name}
                </Typography>
                <Typography
                  variant="body2"
                  component="span"
                  sx={{ color: "text.secondary", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
                >
                  {pending ? (failed ? t("loadFailed") : t("loading")) : templateTags(current, tGallery("photoTag")).join(" · ")}
                </Typography>
              </Box>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1, order: { xs: 3, sm: 0 }, ml: { xs: "auto", sm: 0 }, flexShrink: 0 }}>
                {pending ? null : actions(current)}
              </Box>
              <Divider orientation="vertical" flexItem sx={{ my: 0.5, display: { xs: "none", sm: "block" } }} />
              <IconButton size="small" onClick={onClose} aria-label={t("close")} sx={{ color: "text.secondary", order: { xs: 1, sm: 0 } }}>
                <CloseIcon fontSize="small" />
              </IconButton>
            </Box>
            <Box className="preview-details">
              <Box sx={{ minHeight: 0, overflow: "hidden" }}>
                <Typography id={descriptionId} variant="body2" sx={{ color: "text.secondary", pt: 0.75, pl: 1, pr: 0.75, pb: 0.25 }}>
                  {pending ? null : current.description}
                </Typography>
              </Box>
            </Box>
          </Box>
        </>
      )}
    </Dialog>
  );
}
