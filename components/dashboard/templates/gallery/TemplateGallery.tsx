"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import { useTranslations } from "next-intl";
import { useUser } from "@auth0/nextjs-auth0";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Skeleton from "@mui/material/Skeleton";
import { useTheme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import {
  AddCommentOutlined as AddToChatIcon,
  ArrowBack as ArrowBackIcon,
  ChevronLeft as ChevronLeftIcon,
  ChevronRight as ChevronRightIcon,
  ContentCopyOutlined as DuplicateIcon,
  DashboardOutlined as TemplatesIcon,
  ExpandMore as ExpandMoreIcon,
  OpenInNew as OpenIcon,
} from "@mui/icons-material";
import { visuallyHidden } from "@mui/utils";
import { newCvPath } from "@/components/dashboard/cv-management/cvRoutes";
import { isCurriTemplate, templatePath } from "@/components/dashboard/templates/templateUtils";
import { isPlainClick } from "@/components/jobs/plainClick";
import AddToChatButton, { useAddToChat } from "@/components/ui/AddToChatButton";
import EmptyState from "@/components/ui/EmptyState";
import EntityCard, { ENTITY_THUMBNAIL_AREA_HEIGHT } from "@/components/ui/EntityCard";
import EntityMenu, { type EntityMenuAction } from "@/components/ui/EntityMenu";
import { revalidateTemplateLists, useTemplateRows, useTemplateStylesInUse, useTemplates } from "@/hooks/useTemplates";
import { REDUCED_MOTION, fadeRise, usePrefersReducedMotion } from "@/lib/motion";
import { useTemplateGalleryStore } from "@/store/templateGalleryStore";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import { templateChatItem } from "@/store/chatContextStore";
import type { TemplateListItem } from "@/types/style.types";
import TemplatePreview, { type PreviewList } from "./TemplatePreview";
import TemplateSheet from "./TemplateSheet";
import TemplateGalleryToolbar from "./TemplateGalleryToolbar";
import ViewSwitch, { scrollParent, useLoadGate } from "./ViewSwitch";
import { MAX_TAGS, NO_FILTERS, PREVIEW_PAGE_SIZE, filterCount, templateTags, type TemplateFilters } from "./templateGalleryUtils";

/** The narrowest template card: four to a row on a full-width page. Bigger than a CV's, since the page is the point here. */
export const TEMPLATE_CARD_MIN_WIDTH = 270;

/** Width of the page on a template card; `EntityCard`'s `medium` area shows nearly all of it. */
const TEMPLATE_THUMBNAIL_WIDTH = 232;

/** Card columns of the Templates gallery. */
const TEMPLATE_GRID_COLUMNS = `repeat(auto-fill, minmax(min(${TEMPLATE_CARD_MIN_WIDTH}px, 100%), 1fr))`;
export const TEMPLATE_GRID_SX = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: TEMPLATE_GRID_COLUMNS,
} as const;

/** Spans every column of the collection's grid. */
const fullRowSx = { gridColumn: "1 / -1", minWidth: 0 } as const;

/** Enough cards for the widest first row. */
const ROW_CARDS = 6;

/** Rows one request of the style or photo rows brings. */
const ROW_BATCH = 6;

/** How far past the visible area the next batch of rows is asked for. */
const NEXT_BATCH_MARGIN = 800;

/** The groups that are not a style: the chips' views, the rows' ends and the photo rows. */
const FIXED_GROUPS = ["all", "yours", "everything", "with-photo", "without-photo"];

/** How long the search waits for the typing to pause before it asks the server. */
const SEARCH_DELAY_MS = 300;

/** Cards that stand in while a page loads: the paper, the title and the meta line, in the card's size. */
export function TemplateSkeletons({ count, hold = true }: { count: number; hold?: boolean }) {
  // A changed view waits for these to go before it replaces the one on screen; a later batch of rows does not hold it.
  useLoadGate(hold);
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <Box
          key={i}
          aria-hidden
          sx={(theme) => ({
            border: 1,
            borderColor: "divider",
            borderRadius: `${theme.tokens.radius.lg}px`,
            overflow: "hidden",
          })}
        >
          <Skeleton variant="rectangular" height={ENTITY_THUMBNAIL_AREA_HEIGHT.medium} />
          <Box sx={{ p: 1.5 }}>
            <Skeleton variant="text" width="70%" />
            <Skeleton variant="text" width="30%" />
          </Box>
        </Box>
      ))}
    </>
  );
}

/** The count in a heading: the CV gallery's mono pill. */
function CountPill({ count }: { count: number }) {
  return (
    <Box
      component="span"
      sx={(theme) => ({
        minWidth: 22,
        height: 20,
        px: 0.75,
        borderRadius: `${theme.tokens.radius.pill}px`,
        display: "inline-flex",
        alignItems: "center",
        justifyContent: "center",
        typography: "caption",
        fontFamily: theme.tokens.font.mono,
        fontWeight: 500,
        lineHeight: 1,
        bgcolor: "background.alternate",
        color: "text.secondary",
      })}
    >
      {count}
    </Box>
  );
}

/** What a row's page of the group's list is doing, and how many cards it has. */
interface PageState {
  status: "idle" | "loading" | "done" | "error";
  n: number;
}

/**
 * One page of a row's group (the same list `TemplatePage` reads, so See all and
 * the preview share the cache): its cards at their place in the whole list, then
 * skeletons while it loads, or a Retry when it failed. Page 1 shows the row's
 * first cards until it has its own, so they never blink out.
 */
function RowPage({
  list,
  page,
  enabled,
  fallback,
  skeletons,
  renderCard,
  onState,
}: {
  list: PreviewList;
  page: number;
  enabled: boolean;
  fallback: TemplateListItem[];
  skeletons: number;
  renderCard: RenderCard;
  onState: (page: number, status: PageState["status"], n: number) => void;
}) {
  const t = useTranslations("cv.templateGallery");
  const { templates, isLoading, error, mutate } = useTemplates(
    { group: list.group, sort: list.sort, photo: list.photo, styleIds: list.styleIds, page, limit: PREVIEW_PAGE_SIZE },
    enabled
  );
  const failed = enabled && Boolean(error) && templates.length === 0;
  const status = !enabled ? "idle" : isLoading ? "loading" : failed ? "error" : "done";
  useEffect(() => {
    onState(page, status, templates.length);
  }, [onState, page, status, templates.length]);
  const cards = templates.length > 0 ? templates : fallback;
  return (
    <>
      {cards.map((template, i) => renderCard(template, (page - 1) * PREVIEW_PAGE_SIZE + i, list))}
      {status === "loading" && skeletons > 0 && <TemplateSkeletons count={skeletons} hold={false} />}
      {failed && (
        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <Button size="small" color="inherit" onClick={() => void mutate()} sx={{ fontWeight: 600 }}>
            {t("retry")}
          </Button>
        </Box>
      )}
    </>
  );
}

/** A row's identity: another group, sort or filter is another row, with its own pages. */
const rowKey = (list: PreviewList) => [list.group, list.sort, list.photo, list.styleIds?.join(",")].join("|");

/**
 * A group: the CV gallery's heading (collapse button, label, count, a rule to
 * the edge, See all only while some cards don't fit, and Previous and Next
 * arrows) over one row of cards that scrolls sideways. The arrows slide it by
 * one set of cards (as many as fit); a touch screen or trackpad scrolls it
 * too, and the arrows follow. It starts with the cards it was given. The first
 * Next, or a scroll near its end, loads the group in pages of
 * `PREVIEW_PAGE_SIZE`, which replace those cards in place, and the next page
 * is loaded when the end comes within one set. Opening and closing animate with
 * `Collapse`, and a collapsed group stays collapsed (kept in the browser, per
 * group).
 */
function TemplateGroup({
  groupKey,
  label,
  list,
  initial,
  renderCard,
  onSeeAll,
}: {
  groupKey: string;
  label: string;
  /** The group's whole list: its total is the count. */
  list: PreviewList;
  /** The row's first cards; null while they load. */
  initial: TemplateListItem[] | null;
  renderCard: RenderCard;
  onSeeAll: () => void;
}) {
  const t = useTranslations("cv.templateGallery");
  const collapsed = useTemplateGalleryStore((state) => state.collapsedGroups.includes(groupKey));
  const toggleCollapsed = useTemplateGalleryStore((state) => state.toggleGroupCollapsed);
  const [columns, setColumns] = useState<number | null>(null);
  const [edges, setEdges] = useState({ start: true, end: false });
  const [wanted, setWanted] = useState(0);
  const [pages, setPages] = useState<Record<number, PageState>>({});
  const gridId = useId();
  const wrapRef = useRef<HTMLDivElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const reducedMotion = usePrefersReducedMotion();
  const gap = parseFloat(theme.spacing(2));
  const count = list.total;
  const initialLength = initial?.length ?? 0;
  const maxPages = Math.ceil(count / PREVIEW_PAGE_SIZE);
  const loaded = Math.max(
    initialLength,
    Object.values(pages).reduce((sum, page) => sum + (page.status === "done" ? page.n : 0), 0)
  );
  const lastStatus = wanted > 0 ? (pages[wanted]?.status ?? "loading") : undefined;
  const more = loaded < count && lastStatus !== "error" && (wanted < maxPages || lastStatus === "loading");

  const syncEdges = () => {
    const scroller = scrollerRef.current;
    if (!scroller) return;
    const start = scroller.scrollLeft <= 1;
    const end = scroller.scrollLeft + scroller.clientWidth >= scroller.scrollWidth - 1;
    setEdges((before) => (before.start === start && before.end === end ? before : { start, end }));
  };

  // As many columns as fit, at the width a card has always had; measured again when the row resizes.
  useLayoutEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const measure = () => {
      setColumns(Math.max(1, Math.floor((wrap.clientWidth + gap) / (TEMPLATE_CARD_MIN_WIDTH + gap))));
      syncEdges();
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(wrap);
    return () => observer.disconnect();
  }, [gap]);

  // Pages loading and cards arriving move the end of the row without a scroll event.
  useLayoutEffect(syncEdges);

  const onState = useCallback(
    (page: number, status: PageState["status"], n: number) =>
      setPages((before) => (before[page]?.status === status && before[page].n === n ? before : { ...before, [page]: { status, n } })),
    []
  );

  // Within one set of the end of what is loaded.
  const nearEnd = useCallback(() => {
    const scroller = scrollerRef.current;
    const wrap = wrapRef.current;
    if (!scroller || !wrap) return false;
    return scroller.scrollWidth - scroller.scrollLeft - scroller.clientWidth <= wrap.clientWidth + gap;
  }, [gap]);

  const loadMore = useCallback(() => {
    if (wanted === 0) {
      if (initialLength < count) setWanted(1);
    } else if (lastStatus === "done" && wanted < maxPages) {
      setWanted(wanted + 1);
    }
  }, [wanted, lastStatus, maxPages, initialLength, count]);

  useEffect(() => {
    if (wanted === 0) {
      // A row wider than its first cards needs the rest to fill it.
      if (columns !== null && initialLength < Math.min(count, columns)) setWanted(1);
    } else if (nearEnd()) {
      loadMore();
    }
  }, [wanted, columns, initialLength, count, nearEnd, loadMore]);

  // Where a Next goes once its cards are in the row: they were still on their way when it was pressed.
  const pendingLeft = useRef<number | null>(null);
  const behavior: ScrollBehavior = reducedMotion ? "instant" : "smooth";
  /** Whether the row can scroll to `left`, or nothing more is coming that would let it. */
  const canReach = (scroller: HTMLElement, left: number) => left <= scroller.scrollWidth - scroller.clientWidth + 1 || !more;

  const slide = (direction: 1 | -1) => {
    const scroller = scrollerRef.current;
    const wrap = wrapRef.current;
    if (!scroller || !wrap) return;
    // One set is the row's width and a gap. Sets start at fixed places (cards 1, 5, 9 with four columns),
    // so a swipe, or a Next pressed before the cards came, never shifts the sets after it.
    const set = wrap.clientWidth + gap;
    const at = scroller.scrollLeft / set;
    const left = Math.max(0, direction === 1 ? Math.floor(at + 0.01) + 1 : Math.ceil(at - 0.01) - 1) * set;
    pendingLeft.current = null;
    if (direction === 1) loadMore();
    if (direction === 1 && !canReach(scroller, left)) {
      pendingLeft.current = left;
      return;
    }
    scroller.scrollTo({ left, behavior });
  };

  // A waiting Next goes once its set has cards or skeletons, or nothing more is coming.
  useLayoutEffect(() => {
    const scroller = scrollerRef.current;
    const left = pendingLeft.current;
    if (!scroller || left === null || !canReach(scroller, left)) return;
    pendingLeft.current = null;
    scroller.scrollTo({ left, behavior });
  });

  const arrows = !collapsed && columns !== null && count > columns;
  const arrowSx = {
    color: "text.secondary",
    "&:hover": { bgcolor: "background.alternate" },
    "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
  };

  return (
    <Box component="section" aria-label={label} sx={{ ...fullRowSx, mb: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
          <ButtonBase
            onClick={() => toggleCollapsed(groupKey)}
            aria-expanded={!collapsed}
            aria-controls={gridId}
            sx={(theme) => ({
              borderRadius: `${theme.tokens.radius.sm}px`,
              pr: 0.75,
              py: 0.25,
              ml: -0.5,
              gap: 0.75,
              font: "inherit",
              color: "inherit",
              "&:focus-visible": { outline: "2px solid", outlineColor: "primary.main" },
            })}
          >
            <ExpandMoreIcon
              fontSize="small"
              sx={(theme) => ({
                color: "text.secondary",
                transition: `transform ${theme.tokens.motion.base}ms ${theme.tokens.motion.easing}`,
                transform: collapsed ? "rotate(-90deg)" : "rotate(0deg)",
                [REDUCED_MOTION]: { transition: "none" },
              })}
            />
            <span>{label}</span>
            <CountPill count={count} />
          </ButtonBase>
        </Typography>
        <Box aria-hidden sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
        {!collapsed && count > Math.min(columns ?? Number.POSITIVE_INFINITY, ROW_CARDS) && (
          <Button size="small" color="inherit" onClick={onSeeAll} sx={{ flexShrink: 0 }}>
            {t("seeAll", { count })}
          </Button>
        )}
        {arrows && (
          <Box sx={{ display: "flex", flexShrink: 0, gap: 0.5 }}>
            <IconButton
              size="small"
              aria-label={t("previous", { label })}
              aria-controls={gridId}
              disabled={edges.start}
              onClick={() => slide(-1)}
              sx={arrowSx}
            >
              <ChevronLeftIcon fontSize="small" />
            </IconButton>
            <IconButton
              size="small"
              aria-label={t("next", { label })}
              aria-controls={gridId}
              disabled={edges.end && !more}
              onClick={() => slide(1)}
              sx={arrowSx}
            >
              <ChevronRightIcon fontSize="small" />
            </IconButton>
          </Box>
        )}
      </Box>
      <Collapse in={!collapsed} timeout={reducedMotion ? 0 : theme.tokens.motion.base}>
        <Box ref={wrapRef}>
          {/* One row that scrolls sideways. A scroller clips, so it has padding for the card's 2px lift and its shadow and an equal negative margin: the row stays where it was. */}
          <Box
            id={gridId}
            ref={scrollerRef}
            onScroll={() => {
              syncEdges();
              if (nearEnd()) loadMore();
            }}
            sx={{
              display: "grid",
              gridAutoFlow: "column",
              // The width a card has in a grid of `columns`.
              gridAutoColumns: columns === null ? `min(${TEMPLATE_CARD_MIN_WIDTH}px, 100%)` : `calc((100% - ${(columns - 1) * gap}px) / ${columns})`,
              gap: 2,
              overflowX: "auto",
              overflowY: "hidden",
              scrollSnapType: "x mandatory",
              scrollPaddingInline: theme.spacing(1),
              scrollbarWidth: "none",
              "&::-webkit-scrollbar": { display: "none" },
              "& > *": { scrollSnapAlign: "start" },
              mx: -1,
              px: 1,
              mt: -1,
              pt: 1,
              mb: -3,
              pb: 3,
            }}
          >
            {initial === null ? (
              <TemplateSkeletons count={ROW_CARDS} />
            ) : (
              Array.from({ length: Math.max(wanted, 1) }, (_, i) => {
                const page = i + 1;
                return (
                  <RowPage
                    key={page}
                    list={list}
                    page={page}
                    enabled={page <= wanted}
                    fallback={page === 1 ? initial : []}
                    skeletons={Math.max(0, Math.min(columns ?? 1, count - (page - 1) * PREVIEW_PAGE_SIZE - (page === 1 ? initialLength : 0)))}
                    renderCard={renderCard}
                    onState={onState}
                  />
                );
              })
            )}
          </Box>
        </Box>
      </Collapse>
    </Box>
  );
}

/** The heading of a group's grid: the way back to the rows, the group's name and its count. */
function GridHeading({ label, count, backLabel, onBack }: { label: string; count: number; backLabel: string; onBack: () => void }) {
  return (
    <Box sx={{ ...fullRowSx, display: "flex", alignItems: "center", gap: 1.5, mb: 0.5 }}>
      <Button size="small" color="inherit" startIcon={<ArrowBackIcon />} onClick={onBack} sx={{ flexShrink: 0, ml: -0.5 }}>
        {backLabel}
      </Button>
      <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, lineHeight: 1.4, display: "flex", alignItems: "center", gap: 0.75 }}>
        <span>{label}</span>
        <CountPill count={count} />
      </Typography>
      <Box aria-hidden sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
    </Box>
  );
}

interface CardActions {
  /** Opens the preview of the template at `index` of `list`. */
  onPreview: (template: TemplateListItem, index: number, list: PreviewList) => void;
  /** The Templates page: links, a menu and Add to chat. Browse all shows plain cards that only preview. */
  browse: boolean;
  userId: string | null;
  onDuplicate: (templateId: string) => void;
  onDelete: (templateId: string) => void;
}

type RenderCard = (template: TemplateListItem, index: number, list: PreviewList, delayMs?: number) => React.ReactNode;

/** The Templates gallery's card: a plain click previews, a middle or ctrl click opens the workspace. */
function GalleryCard({
  template,
  index,
  list,
  actions,
  delayMs,
}: {
  template: TemplateListItem;
  index: number;
  list: PreviewList;
  actions: CardActions;
  /** Fades the card in after this long (the cards Show more adds); without it the card is simply there. */
  delayMs?: number;
}) {
  const t = useTranslations("cv.templateGallery");
  const router = useRouter();
  const addToChat = useAddToChat();
  const { browse, userId, onPreview, onDuplicate, onDelete } = actions;
  const chatItem = templateChatItem(template);
  const own = !isCurriTemplate(template, userId);
  const menuActions: EntityMenuAction[] = [
    { label: t("card.open"), icon: <OpenIcon fontSize="small" />, onClick: () => router.push(templatePath(template.id)) },
    { label: t("card.addToChat"), icon: <AddToChatIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
    { label: t("card.duplicate"), icon: <DuplicateIcon fontSize="small" />, onClick: () => onDuplicate(template.id) },
  ];
  return (
    <Box
      sx={(theme) => ({
        display: "flex",
        flexDirection: "column",
        minWidth: 0,
        ...(delayMs !== undefined && fadeRise(theme, delayMs)),
        "& > article": {
          flex: 1,
          transition: `border-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, box-shadow ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}, transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
        },
        // The card lifts under the pointer or a focus inside it, as the template cards always did.
        "&:hover > article, &:focus-within > article": {
          transform: "translateY(-2px)",
          borderColor: theme.palette.primary.line,
          boxShadow: theme.tokens.shadow.md,
        },
        [REDUCED_MOTION]: { animation: "none", "& > article": { transition: "none", transform: "none !important" } },
      })}
    >
      <EntityCard
        title={template.name}
        href={browse ? templatePath(template.id) : undefined}
        onOpen={(event) => {
          // A ctrl, cmd or shift click is the browser's: the workspace opens in a new tab.
          if (browse && !isPlainClick(event)) return;
          event.preventDefault();
          onPreview(template, index, list);
        }}
        thumbnailSize="medium"
        thumbnail={
          <Box
            sx={(theme) => ({
              width: TEMPLATE_THUMBNAIL_WIDTH,
              flex: "none",
              boxShadow: theme.tokens.shadow.md,
              pointerEvents: "none",
            })}
          >
            <TemplateSheet src={template.thumbnailUrl} />
          </Box>
        }
        meta={
          template.description ? (
            // One line: the search matches the description too.
            <Box
              component="span"
              title={template.description}
              sx={{ flex: "1 1 100%", minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}
            >
              {template.description}
            </Box>
          ) : undefined
        }
        actions={browse ? <AddToChatButton item={chatItem} label={chatItem.label} /> : undefined}
        menu={
          browse ? (
            <EntityMenu
              actions={menuActions}
              entityName={t("card.entityName")}
              onDelete={own ? () => onDelete(template.id) : undefined}
              label={t("card.moreFor", { name: template.name })}
            />
          ) : undefined
        }
        tags={templateTags(template, t("photoTag"))}
        maxTags={MAX_TAGS}
      />
    </Box>
  );
}

/** What orders and narrows every list of a view: the persisted sort and the View menu's filters. */
type ViewShape = Pick<PreviewList, "sort" | "photo" | "styleIds">;

/** A group's first row: its heading, its total and up to a row of cards, fetched on their own. */
function TemplateRow({
  group,
  label,
  shape,
  renderCard,
  onSeeAll,
}: {
  group: string;
  label: string;
  shape: ViewShape;
  renderCard: RenderCard;
  onSeeAll: () => void;
}) {
  const { templates, total, isLoading, error } = useTemplates({ group, limit: ROW_CARDS, ...shape });
  // A group with nothing in it (the user has no templates of their own, or none matches the filters) has no row.
  if (!isLoading && (total === 0 || (error && templates.length === 0))) return null;
  const list: PreviewList = { group, total, ...shape };
  return (
    <TemplateGroup
      key={rowKey(list)}
      groupKey={group}
      label={label}
      list={list}
      initial={isLoading ? null : templates}
      renderCard={renderCard}
      onSeeAll={onSeeAll}
    />
  );
}

/**
 * One batch of the style or photo rows, fetched together (`GET /templates/rows`):
 * a `TemplateGroup` per row, then, while more rows are left, a sentinel. When
 * the sentinel comes within `NEXT_BATCH_MARGIN` of the visible area the next
 * batch renders after this one and stays. The observer's root is the scrolling
 * ancestor of the gallery (Browse all's dialog, or the page), since a null root
 * does not see past a scrolling dialog's edge.
 */
function TemplateRowsBatch({
  by,
  offset,
  shape,
  renderCard,
  onSeeAll,
}: {
  by: "style" | "photo";
  offset: number;
  shape: ViewShape;
  renderCard: RenderCard;
  onSeeAll: (group: string) => void;
}) {
  const { rows, nextOffset, isLoading, error, mutate } = useTemplateRows({ by, offset, rows: ROW_BATCH, cards: ROW_CARDS, ...shape });
  const [showNext, setShowNext] = useState(false);
  const sentinel = useRef<HTMLDivElement>(null);
  const waiting = nextOffset !== null && !showNext;

  useEffect(() => {
    const element = sentinel.current;
    if (!waiting || !element || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) setShowNext(true);
      },
      { root: scrollParent(element), rootMargin: `${NEXT_BATCH_MARGIN}px 0px` }
    );
    observer.observe(element);
    return () => observer.disconnect();
  }, [waiting]);

  if (isLoading) {
    // One row of cards: the grid crops what wraps.
    return (
      <Box aria-hidden sx={{ ...fullRowSx, ...TEMPLATE_GRID_SX, gridTemplateRows: "auto", gridAutoRows: 0, rowGap: 0, overflow: "hidden", mb: 1.5 }}>
        <TemplateSkeletons count={ROW_CARDS} hold={offset === 0} />
      </Box>
    );
  }
  if (error && rows.length === 0) return <FailedTemplates onRetry={() => void mutate()} />;
  return (
    <>
      {rows.map((row) => {
        const list: PreviewList = { group: row.group, ...shape, total: row.total };
        return (
          <TemplateGroup
            key={rowKey(list)}
            groupKey={row.group}
            label={row.label}
            list={list}
            initial={row.templates}
            renderCard={renderCard}
            onSeeAll={() => onSeeAll(row.group)}
          />
        );
      })}
      {nextOffset !== null &&
        (showNext ? (
          <TemplateRowsBatch by={by} offset={nextOffset} shape={shape} renderCard={renderCard} onSeeAll={onSeeAll} />
        ) : (
          <Box ref={sentinel} aria-hidden sx={{ ...fullRowSx, height: "1px" }} />
        ))}
    </>
  );
}

/** The part of a list a grid draws: which templates (`group`, `q`, the view's shape) and where in the preview's list they start. */
interface GridSegment extends ViewShape {
  group?: string;
  q?: string;
  /** Cards to show, from the first. */
  take: number;
  /** Index in the preview's list of this segment's first template. */
  offset: number;
}

/** One page of a segment: skeletons while it loads, else up to `count` cards; cards past the first screenful fade in one after another. */
function TemplatePage({
  segment,
  page,
  count,
  list,
  renderCard,
}: {
  segment: GridSegment;
  page: number;
  count: number;
  list: PreviewList;
  renderCard: RenderCard;
}) {
  const { group, q, sort, photo, styleIds } = segment;
  const { templates, isLoading } = useTemplates({ group, q, sort, photo, styleIds, page, limit: PREVIEW_PAGE_SIZE });
  if (isLoading) return <TemplateSkeletons count={count} />;
  return (
    <>
      {templates.slice(0, count).map((template, i) => {
        const index = segment.offset + (page - 1) * PREVIEW_PAGE_SIZE + i;
        return renderCard(template, index, list, index >= PREVIEW_PAGE_SIZE ? (index % PREVIEW_PAGE_SIZE) * 25 : undefined);
      })}
    </>
  );
}

/** The first `take` cards of a segment, a page at a time. */
function TemplatePages({ segment, list, renderCard }: { segment: GridSegment; list: PreviewList; renderCard: RenderCard }) {
  const pages = Math.ceil(segment.take / PREVIEW_PAGE_SIZE);
  return (
    <>
      {Array.from({ length: pages }, (_, i) => (
        <TemplatePage
          key={i + 1}
          segment={segment}
          page={i + 1}
          count={Math.min(PREVIEW_PAGE_SIZE, segment.take - i * PREVIEW_PAGE_SIZE)}
          list={list}
          renderCard={renderCard}
        />
      ))}
    </>
  );
}

/** Skeleton cards in the gallery's grid, announced as loading. */
function LoadingTemplates() {
  const t = useTranslations("cv.templateGallery");
  return (
    <Box role="status" aria-busy sx={{ ...fullRowSx, ...TEMPLATE_GRID_SX }}>
      <Box component="span" sx={visuallyHidden}>
        {t("loading")}
      </Box>
      <TemplateSkeletons count={8} />
    </Box>
  );
}

function FailedTemplates({ onRetry }: { onRetry: () => void }) {
  const t = useTranslations("cv.templateGallery");
  return (
    <Alert
      severity="error"
      sx={fullRowSx}
      action={
        <Button color="inherit" size="small" onClick={onRetry} sx={{ fontWeight: 600 }}>
          {t("retry")}
        </Button>
      }
    >
      {t("failed")}
    </Alert>
  );
}

export interface GalleryState {
  query: string;
  setQuery: (value: string) => void;
  filter: string;
  setFilter: (value: string) => void;
  /** The templates the view shows: the user's and Curri's in the rows, else the group's or the search's. Null until the first view is known; after that the last count stays while the next view loads. */
  count: number | null;
  /** Shows what the page's address says when it changed from outside (Back, Forward, the nav's Templates link), without writing it back. */
  goTo: (state: { group: string; q: string }) => void;
  toolbar: React.ReactNode;
  content: React.ReactNode;
}

export interface TemplateGalleryOptions {
  /** The Templates page: links, menus and Add to chat; Use this template and Open in the preview. Otherwise a preview's primary action chooses the template (Browse all). */
  browse?: boolean;
  onChoose?: (template: TemplateListItem) => void;
  /** The group and the search to start with (the page's URL). */
  initial?: { group?: string; q?: string };
  /** Called when the group or the (debounced) search changes: the page writes them to its URL. A new group is a new history entry (`push`), typing a search replaces the entry. */
  onStateChange?: (state: { group: string; q: string }, history: "push" | "replace") => void;
}

/**
 * The gallery's toolbar and content, for the Templates page and for Browse
 * all: a row per style (Group by Styles) or per photo spot (Photo), loaded in
 * batches as they scroll into view, or a paged grid for a chip, See all, a
 * search or Group by None. The View menu's sort, grouping and filters apply to all of
 * them, and the preview comes with it and steps through the whole list it was
 * opened from.
 */
export function useTemplateGallery({
  browse = true,
  onChoose,
  initial,
  onStateChange,
}: TemplateGalleryOptions = {}): GalleryState {
  const t = useTranslations("cv.templateGallery");
  const router = useRouter();
  const { user, isLoading: userLoading } = useUser();
  const userId = user?.sub ?? null;
  // The names of the groups that are not a style, as a grid's heading shows them.
  const groupLabels: Record<string, string> = {
    yours: t("groups.yours"),
    everything: t("groups.everything"),
    "with-photo": t("groups.withPhoto"),
    "without-photo": t("groups.withoutPhoto"),
  };
  const { duplicateTemplate, deleteTemplate } = useTemplateActions();
  const { styles, isLoading: stylesLoading } = useTemplateStylesInUse();
  const sort = useTemplateGalleryStore((state) => state.sort);
  const groupBy = useTemplateGalleryStore((state) => state.groupBy);

  const [filter, setFilterState] = useState(initial?.group || "all");
  const [query, setQueryState] = useState(initial?.q ?? "");
  // What the server is asked: the search once the typing pauses.
  const [search, setSearch] = useState((initial?.q ?? "").trim());
  const [filters, setFilters] = useState<TemplateFilters>(NO_FILTERS);
  const [previewing, setPreviewing] = useState<{ list: PreviewList; index: number; opened: TemplateListItem | null } | null>(null);

  useEffect(() => {
    const text = query.trim();
    const timer = setTimeout(() => setSearch(text), text === "" ? 0 : SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // A group is a fixed one or a style; a style that is not in use (an old link) is All.
  const knownGroup = FIXED_GROUPS.includes(filter) || stylesLoading || styles.some((style) => style.id === filter);
  const group = knownGroup ? filter : "all";

  const reported = useRef({ group: filter, q: search });
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  });
  useEffect(() => {
    const before = reported.current;
    if (before.group === group && before.q === search) return;
    reported.current = { group, q: search };
    onStateChangeRef.current?.({ group, q: search }, before.group === group ? "replace" : "push");
  }, [group, search]);

  const goTo = useCallback(({ group: nextGroup, q }: { group: string; q: string }) => {
    const text = q.trim();
    reported.current = { group: nextGroup, q: text };
    setPreviewing(null);
    setFilterState(nextGroup);
    setQueryState(q);
    setSearch(text);
  }, []);

  // The shape of the view: what orders and narrows every list in it.
  const filtered = filterCount(filters) > 0;
  const shape: ViewShape = { sort, photo: filters.photo || undefined, styleIds: filters.styleIds.length > 0 ? filters.styleIds : undefined };
  const viewKey = [group, search, groupBy, sort, filters.photo, filters.styleIds.join(",")].join("|");

  // Show more belongs to one view: another view starts at the first page again.
  const [paged, setPaged] = useState({ key: viewKey, pages: 1 });
  const pages = paged.key === viewKey ? paged.pages : 1;

  const setFilter = (value: string) => {
    setFilterState(value);
    setQueryState("");
    setSearch("");
  };
  const setQuery = (value: string) => {
    setQueryState(value);
  };

  // The rows; else one paged grid. Group by None lists Your templates first, then everything, when nothing narrows it.
  const rows = !search && group === "all" && groupBy !== "none";
  const segmented = !search && group === "all" && groupBy === "none" && !filtered;
  const gridGroup = segmented ? "everything" : group === "all" ? undefined : group;
  // The rows' two ends are read here too (the same pages as their rows), for the count and the empty state.
  const yours = useTemplates({ group: "yours", limit: ROW_CARDS, ...shape }, rows);
  const everything = useTemplates({ group: "everything", limit: ROW_CARDS, ...shape }, rows);
  // The first page of the grid: its total, and the cards.
  const first = useTemplates({ group: gridGroup, q: search, limit: PREVIEW_PAGE_SIZE, ...shape }, !rows);
  const yoursFirst = useTemplates({ group: "yours", limit: PREVIEW_PAGE_SIZE, ...shape }, segmented);

  const actions: CardActions = {
    browse,
    userId,
    onPreview: (template, index, list) => setPreviewing({ list, index, opened: template }),
    onDuplicate: (templateId) => void duplicateTemplate(templateId).catch(() => undefined),
    onDelete: (templateId) => void deleteTemplate(templateId).catch(() => undefined),
  };
  const renderCard: RenderCard = (template, index, list, delayMs) => (
    <GalleryCard key={template.id} template={template} index={index} list={list} actions={actions} delayMs={delayMs} />
  );
  const clearFilters = () => setFilters(NO_FILTERS);

  let content: React.ReactNode;
  let count: number | null = null;
  if (rows) {
    const failed = Boolean(everything.error) && everything.templates.length === 0;
    const waiting = userLoading || yours.isLoading || everything.isLoading;
    if (!waiting && !failed) count = yours.total + everything.total;
    if (waiting) {
      content = <LoadingTemplates />;
    } else if (failed) {
      content = <FailedTemplates onRetry={() => void revalidateTemplateLists()} />;
    } else if (count === 0) {
      content = (
        <Box sx={fullRowSx}>
          <EmptyState
            icon={<TemplatesIcon />}
            title={t("empty.title")}
            description={filtered ? t("empty.noMatchFilters") : t("empty.noneAvailable")}
            action={filtered ? { label: t("empty.clearFilters"), onClick: clearFilters } : undefined}
          />
        </Box>
      );
    } else {
      content = (
        <>
          <TemplateRow group="yours" label={groupLabels.yours} shape={shape} renderCard={renderCard} onSeeAll={() => setFilter("yours")} />
          <TemplateRowsBatch by={groupBy === "photo" ? "photo" : "style"} offset={0} shape={shape} renderCard={renderCard} onSeeAll={setFilter} />
          {groupBy === "styles" && (
            <TemplateRow group="everything" label={groupLabels.everything} shape={shape} renderCard={renderCard} onSeeAll={() => setFilter("everything")} />
          )}
        </>
      );
    }
  } else {
    // A group's grid has a heading, with the way back, whatever it holds.
    const label = group === "all" ? null : (groupLabels[group] ?? styles.find((style) => style.id === group)?.name ?? group);
    const backLabel = groupBy === "styles" ? t("backToStyles") : t("backToTemplates");
    const failed = Boolean(first.error) && first.templates.length === 0;
    const waiting = first.isLoading || userLoading || (segmented && yoursFirst.isLoading);
    const yoursTotal = segmented ? yoursFirst.total : 0;
    const total = first.total + yoursTotal;
    if (!waiting && !failed) count = total;
    if (waiting) {
      content = <LoadingTemplates />;
    } else if (failed) {
      content = <FailedTemplates onRetry={() => void first.mutate()} />;
    } else if (total === 0) {
      const action = filtered
        ? { label: t("empty.clearFilters"), onClick: clearFilters }
        : search
          ? { label: t("empty.clearSearch"), onClick: () => setQuery("") }
          : { label: t("empty.showAll"), onClick: () => setFilter("all") };
      content = (
        <>
          {label !== null && <GridHeading label={label} count={0} backLabel={backLabel} onBack={() => setFilter("all")} />}
          <Box sx={fullRowSx}>
            <EmptyState
              icon={<TemplatesIcon />}
              title={t("empty.title")}
              description={filtered ? t("empty.noMatchFilters") : search ? t("empty.tryAnother") : t("empty.noneHere")}
              action={action}
            />
          </Box>
        </>
      );
    } else {
      const q = search || undefined;
      const list: PreviewList = { group: gridGroup, q, ...shape, total, before: segmented ? { group: "yours", total: yoursTotal } : undefined };
      const shownPages = Math.min(pages, Math.ceil(total / PREVIEW_PAGE_SIZE));
      const shown = Math.min(shownPages * PREVIEW_PAGE_SIZE, total);
      const yoursShown = Math.min(shown, yoursTotal);
      content = (
        <>
          {label !== null && (
            <GridHeading label={label} count={total} backLabel={backLabel} onBack={() => setFilter("all")} />
          )}
          {segmented && yoursShown > 0 && (
            <TemplatePages segment={{ group: "yours", ...shape, take: yoursShown, offset: 0 }} list={list} renderCard={renderCard} />
          )}
          <TemplatePages segment={{ group: gridGroup, q, ...shape, take: shown - yoursShown, offset: yoursTotal }} list={list} renderCard={renderCard} />
          {total > shown && (
            <Box sx={{ ...fullRowSx, display: "flex", flexDirection: "column", alignItems: "center", gap: 1, pt: 1 }}>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {t("showing", { shown, total })}
              </Typography>
              <Button variant="outlined" color="inherit" sx={{ borderColor: "divider" }} onClick={() => setPaged({ key: viewKey, pages: shownPages + 1 })}>
                {t("showMore")}
              </Button>
            </Box>
          )}
        </>
      );
    }
  }

  // The header keeps the last count while the next view loads: its line does not come and go.
  const lastCount = useRef<number | null>(null);
  useEffect(() => {
    if (count !== null) lastCount.current = count;
  });

  const toolbar = (
    <TemplateGalleryToolbar
      query={query}
      onQueryChange={setQuery}
      chip={group === "all" || group === "yours" ? group : ""}
      onChipChange={setFilter}
      filters={filters}
      onFiltersChange={setFilters}
    />
  );

  return {
    query,
    setQuery,
    filter: group,
    setFilter,
    count: count ?? lastCount.current,
    goTo,
    toolbar,
    content: (
      <>
        <ViewSwitch viewKey={viewKey} scrollKey={group} homeKey="all" columns={TEMPLATE_GRID_COLUMNS}>
          {content}
        </ViewSwitch>
        <TemplatePreview
          list={previewing?.list ?? null}
          index={previewing?.index ?? 0}
          opened={previewing?.opened ?? null}
          onIndexChange={(index) => setPreviewing((current) => current && { ...current, index, opened: null })}
          onClose={() => setPreviewing(null)}
          actions={(template) =>
            browse ? (
              <>
                <AddToChatButton item={templateChatItem(template)} label={template.name} />
                <Button
                  size="small"
                  variant="outlined"
                  color="inherit"
                  sx={{ borderColor: "divider", whiteSpace: "nowrap" }}
                  onClick={() => router.push(templatePath(template.id))}
                >
                  {t("preview.open")}
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  sx={{ whiteSpace: "nowrap" }}
                  onClick={() => router.push(newCvPath(null, null, template.id))}
                >
                  {t("preview.useThis")}
                </Button>
              </>
            ) : (
              <Button
                size="small"
                variant="contained"
                sx={{ whiteSpace: "nowrap" }}
                onClick={() => {
                  setPreviewing(null);
                  onChoose?.(template);
                }}
              >
                {t("preview.choose")}
              </Button>
            )
          }
        />
      </>
    ),
  };
}
