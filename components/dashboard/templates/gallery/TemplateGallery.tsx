"use client";

import React, { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Collapse from "@mui/material/Collapse";
import Skeleton from "@mui/material/Skeleton";
import { useTheme } from "@mui/material/styles";
import Typography from "@mui/material/Typography";
import {
  AddCommentOutlined as AddToChatIcon,
  ArrowBack as ArrowBackIcon,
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

/** The names of the groups that are not a style, as a grid's heading shows them. */
const GROUP_LABELS: Record<string, string> = {
  yours: "Your templates",
  everything: "All templates",
  "with-photo": "With photo",
  "without-photo": "Without photo",
};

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

/**
 * A group: the CV gallery's heading (collapse button, label, count, a rule to
 * the edge) over one row of cards, with See all only while some don't fit.
 * Opening and closing animate with `Collapse`, and a collapsed group stays
 * collapsed (kept in the browser, per group).
 */
function TemplateGroup({
  groupKey,
  label,
  count,
  onSeeAll,
  children,
}: {
  groupKey: string;
  label: string;
  count: number;
  onSeeAll: () => void;
  children: React.ReactNode;
}) {
  const collapsed = useTemplateGalleryStore((state) => state.collapsedGroups.includes(groupKey));
  const toggleCollapsed = useTemplateGalleryStore((state) => state.toggleGroupCollapsed);
  const [columns, setColumns] = useState(Number.POSITIVE_INFINITY);
  const gridId = useId();
  const gridRef = useRef<HTMLDivElement>(null);
  const theme = useTheme();
  const reducedMotion = usePrefersReducedMotion();

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => setColumns(getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, []);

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
        {!collapsed && count > Math.min(columns, ROW_CARDS) && (
          <Button size="small" color="inherit" onClick={onSeeAll} sx={{ flexShrink: 0 }}>
            See all {count}
          </Button>
        )}
      </Box>
      <Collapse in={!collapsed} timeout={reducedMotion ? 0 : theme.tokens.motion.base}>
        {/* One row: as many cards as there are columns, and nothing clipped, so a card can lift under the pointer. */}
        <Box id={gridId} ref={gridRef} sx={TEMPLATE_GRID_SX}>
          {React.Children.toArray(children).slice(0, columns)}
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
  const router = useRouter();
  const addToChat = useAddToChat();
  const { browse, userId, onPreview, onDuplicate, onDelete } = actions;
  const chatItem = templateChatItem(template);
  const own = !isCurriTemplate(template, userId);
  const menuActions: EntityMenuAction[] = [
    { label: "Open", icon: <OpenIcon fontSize="small" />, onClick: () => router.push(templatePath(template.id)) },
    { label: "Add to chat", icon: <AddToChatIcon fontSize="small" />, onClick: () => addToChat(chatItem) },
    { label: "Duplicate", icon: <DuplicateIcon fontSize="small" />, onClick: () => onDuplicate(template.id) },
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
              entityName="template"
              onDelete={own ? () => onDelete(template.id) : undefined}
              label={`More for ${template.name}`}
            />
          ) : undefined
        }
        tags={templateTags(template)}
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
  const list = { group, total, ...shape };
  return (
    <TemplateGroup groupKey={group} label={label} count={total} onSeeAll={onSeeAll}>
      {isLoading ? <TemplateSkeletons count={ROW_CARDS} /> : templates.map((template, i) => renderCard(template, i, list))}
    </TemplateGroup>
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
          <TemplateGroup key={row.group} groupKey={row.group} label={row.label} count={row.total} onSeeAll={() => onSeeAll(row.group)}>
            {row.templates.map((template, i) => renderCard(template, i, list))}
          </TemplateGroup>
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
  return (
    <Box role="status" aria-busy sx={{ ...fullRowSx, ...TEMPLATE_GRID_SX }}>
      <Box component="span" sx={visuallyHidden}>
        Loading templates
      </Box>
      <TemplateSkeletons count={8} />
    </Box>
  );
}

function FailedTemplates({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert
      severity="error"
      sx={fullRowSx}
      action={
        <Button color="inherit" size="small" onClick={onRetry} sx={{ fontWeight: 600 }}>
          Retry
        </Button>
      }
    >
      Failed to load templates. Please try again.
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
  const router = useRouter();
  const { user, isLoading: userLoading } = useUser();
  const userId = user?.sub ?? null;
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
            title="No templates found"
            description={filtered ? "No template matches these filters." : "No templates available."}
            action={filtered ? { label: "Clear filters", onClick: clearFilters } : undefined}
          />
        </Box>
      );
    } else {
      content = (
        <>
          <TemplateRow group="yours" label="Your templates" shape={shape} renderCard={renderCard} onSeeAll={() => setFilter("yours")} />
          <TemplateRowsBatch by={groupBy === "photo" ? "photo" : "style"} offset={0} shape={shape} renderCard={renderCard} onSeeAll={setFilter} />
          {groupBy === "styles" && (
            <TemplateRow group="everything" label="All templates" shape={shape} renderCard={renderCard} onSeeAll={() => setFilter("everything")} />
          )}
        </>
      );
    }
  } else {
    // A group's grid has a heading, with the way back, whatever it holds.
    const label = group === "all" ? null : (GROUP_LABELS[group] ?? styles.find((style) => style.id === group)?.name ?? group);
    const backLabel = groupBy === "styles" ? "All styles" : "All templates";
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
        ? { label: "Clear filters", onClick: clearFilters }
        : search
          ? { label: "Clear search", onClick: () => setQuery("") }
          : { label: "Show all templates", onClick: () => setFilter("all") };
      content = (
        <>
          {label !== null && <GridHeading label={label} count={0} backLabel={backLabel} onBack={() => setFilter("all")} />}
          <Box sx={fullRowSx}>
            <EmptyState
              icon={<TemplatesIcon />}
              title="No templates found"
              description={filtered ? "No template matches these filters." : search ? "Try another word, or clear the search." : "No templates here yet."}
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
                Showing {shown} of {total}
              </Typography>
              <Button variant="outlined" color="inherit" sx={{ borderColor: "divider" }} onClick={() => setPaged({ key: viewKey, pages: shownPages + 1 })}>
                Show more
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
                  Open
                </Button>
                <Button
                  size="small"
                  variant="contained"
                  sx={{ whiteSpace: "nowrap" }}
                  onClick={() => router.push(newCvPath(null, null, template.id))}
                >
                  Use this template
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
                Choose this template
              </Button>
            )
          }
        />
      </>
    ),
  };
}
