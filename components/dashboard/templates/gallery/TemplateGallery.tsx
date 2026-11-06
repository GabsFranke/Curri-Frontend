"use client";

import React, { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useUser } from "@auth0/nextjs-auth0";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Skeleton from "@mui/material/Skeleton";
import Typography from "@mui/material/Typography";
import {
  AddCommentOutlined as AddToChatIcon,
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
import Toolbar from "@/components/ui/Toolbar";
import { revalidateTemplateLists, useTemplateGroups, useTemplates } from "@/hooks/useTemplates";
import { useTemplateActions } from "@/hooks/useTemplateActions";
import { templateChatItem } from "@/store/chatContextStore";
import type { TemplateListItem } from "@/types/style.types";
import TemplatePreview, { type PreviewList } from "./TemplatePreview";
import TemplateSheet from "./TemplateSheet";
import { MAX_TAGS, PREVIEW_PAGE_SIZE, templateTags } from "./templateGalleryUtils";

/** The narrowest template card: four to a row on a full-width page. Bigger than a CV's, since the page is the point here. */
export const TEMPLATE_CARD_MIN_WIDTH = 270;

/** Width of the page on a template card; `EntityCard`'s `medium` area shows nearly all of it. */
const TEMPLATE_THUMBNAIL_WIDTH = 232;

/** Card columns of the Templates gallery. */
export const TEMPLATE_GRID_SX = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: `repeat(auto-fill, minmax(min(${TEMPLATE_CARD_MIN_WIDTH}px, 100%), 1fr))`,
} as const;

/** Spans every column of the collection's grid. */
const fullRowSx = { gridColumn: "1 / -1", minWidth: 0 } as const;

/** Only the first row of cards shows: the others take no height. */
const firstRowOnlySx = { ...TEMPLATE_GRID_SX, gridTemplateRows: "auto", gridAutoRows: 0, rowGap: 0, overflow: "hidden" } as const;

/** Enough cards for the widest first row. */
const ROW_CARDS = 6;

/** How long the search waits for the typing to pause before it asks the server. */
const SEARCH_DELAY_MS = 300;

/** Cards that stand in while a page loads: the paper, the title and the meta line, in the card's size. */
export function TemplateSkeletons({ count }: { count: number }) {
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

/**
 * A group: the CV gallery's heading (collapse button, label, count, a rule to
 * the edge) over one row of cards, with See all only while some don't fit.
 */
function TemplateGroup({
  label,
  count,
  onSeeAll,
  children,
}: {
  label: string;
  count: number;
  onSeeAll: () => void;
  children: React.ReactNode;
}) {
  const [collapsed, setCollapsed] = useState(false);
  const [columns, setColumns] = useState(Number.POSITIVE_INFINITY);
  const gridId = useId();
  const gridRef = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const grid = gridRef.current;
    if (!grid) return;
    const measure = () => setColumns(getComputedStyle(grid).gridTemplateColumns.split(" ").length);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(grid);
    return () => observer.disconnect();
  }, [collapsed]);

  return (
    <Box component="section" aria-label={label} sx={{ ...fullRowSx, mb: 1.5 }}>
      <Box sx={{ display: "flex", alignItems: "center", gap: 1.5, mb: 1.5 }}>
        <Typography variant="subtitle1" component="h2" sx={{ fontWeight: 600, lineHeight: 1.4 }}>
          <ButtonBase
            onClick={() => setCollapsed((value) => !value)}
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
              })}
            />
            <span>{label}</span>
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
          </ButtonBase>
        </Typography>
        <Box aria-hidden sx={{ flex: 1, height: "1px", bgcolor: "divider" }} />
        {!collapsed && count > Math.min(columns, ROW_CARDS) && (
          <Button size="small" color="inherit" onClick={onSeeAll} sx={{ flexShrink: 0 }}>
            See all {count}
          </Button>
        )}
      </Box>
      {!collapsed && (
        <Box id={gridId} ref={gridRef} sx={firstRowOnlySx}>
          {children}
        </Box>
      )}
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

type RenderCard = (template: TemplateListItem, index: number, list: PreviewList) => React.ReactNode;

/** The Templates gallery's card: a plain click previews, a middle or ctrl click opens the workspace. */
function GalleryCard({
  template,
  index,
  list,
  actions,
}: {
  template: TemplateListItem;
  index: number;
  list: PreviewList;
  actions: CardActions;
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
  );
}

/** A group's first row: its heading, its total and up to a row of cards, fetched on their own. */
function TemplateRow({
  group,
  label,
  renderCard,
  onSeeAll,
}: {
  group: string;
  label: string;
  renderCard: RenderCard;
  onSeeAll: () => void;
}) {
  const { templates, total, isLoading, error } = useTemplates({ group, limit: ROW_CARDS });
  // A group with nothing in it (the user has no templates of their own) has no row.
  if (!isLoading && (total === 0 || (error && templates.length === 0))) return null;
  const list = { group, total };
  return (
    <TemplateGroup label={label} count={total} onSeeAll={onSeeAll}>
      {isLoading ? <TemplateSkeletons count={ROW_CARDS} /> : templates.map((template, i) => renderCard(template, i, list))}
    </TemplateGroup>
  );
}

/** One page of a group or a search, after the first. */
function TemplatePage({
  group,
  q,
  page,
  total,
  renderCard,
}: {
  group?: string;
  q?: string;
  page: number;
  total: number;
  renderCard: RenderCard;
}) {
  const { templates, isLoading } = useTemplates({ group, q, page, limit: PREVIEW_PAGE_SIZE });
  if (isLoading) return <TemplateSkeletons count={Math.min(PREVIEW_PAGE_SIZE, total - (page - 1) * PREVIEW_PAGE_SIZE)} />;
  return <>{templates.map((template, i) => renderCard(template, (page - 1) * PREVIEW_PAGE_SIZE + i, { group, q, total }))}</>;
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
  /** The templates the view shows: the user's and Curri's in the rows, else the group's or the search's. Null while unknown. */
  count: number | null;
  toolbar: React.ReactNode;
  content: React.ReactNode;
}

export interface TemplateGalleryOptions {
  /** The Templates page: links, menus and Add to chat; Use this template and Open in the preview. Otherwise a preview's primary action chooses the template (Browse all). */
  browse?: boolean;
  onChoose?: (template: TemplateListItem) => void;
  /** The group and the search to start with (the page's URL). */
  initial?: { group?: string; q?: string };
  /** Called when the group or the (debounced) search changes: the page writes them to its URL. */
  onStateChange?: (state: { group: string; q: string }) => void;
}

/**
 * The gallery's toolbar and content, for the Templates page and for Browse
 * all: a row per group, or a paged grid for a group chip, See all or a
 * search. The preview comes with it and steps through the whole list it was
 * opened from.
 */
export function useTemplateGallery({ browse = true, onChoose, initial, onStateChange }: TemplateGalleryOptions = {}): GalleryState {
  const router = useRouter();
  const { user, isLoading: userLoading } = useUser();
  const userId = user?.sub ?? null;
  const { duplicateTemplate, deleteTemplate } = useTemplateActions();
  const { groups, isLoading: groupsLoading } = useTemplateGroups();

  const [filter, setFilterState] = useState(initial?.group || "all");
  const [query, setQueryState] = useState(initial?.q ?? "");
  // What the server is asked: the search once the typing pauses.
  const [search, setSearch] = useState((initial?.q ?? "").trim());
  const [pages, setPages] = useState(1);
  const [previewing, setPreviewing] = useState<{ list: PreviewList; index: number; opened: TemplateListItem | null } | null>(null);

  useEffect(() => {
    const text = query.trim();
    const timer = setTimeout(() => setSearch(text), text === "" ? 0 : SEARCH_DELAY_MS);
    return () => clearTimeout(timer);
  }, [query]);

  // A group the server does not list (an old link) is All.
  const knownGroup = filter === "all" || filter === "yours" || filter === "everything" || groupsLoading || groups.some((item) => item.id === filter);
  const group = knownGroup ? filter : "all";

  const reported = useRef({ group: filter, q: search });
  const onStateChangeRef = useRef(onStateChange);
  useEffect(() => {
    onStateChangeRef.current = onStateChange;
  });
  useEffect(() => {
    if (reported.current.group === group && reported.current.q === search) return;
    reported.current = { group, q: search };
    onStateChangeRef.current?.({ group, q: search });
  }, [group, search]);

  const setFilter = (value: string) => {
    setFilterState(value);
    setQueryState("");
    setSearch("");
    setPages(1);
  };
  const setQuery = (value: string) => {
    setQueryState(value);
    setPages(1);
  };

  const rows = !search && group === "all";
  // The rows' two ends are read here too (the same pages as their rows), for the count and the empty state.
  const yours = useTemplates({ group: "yours", limit: ROW_CARDS }, rows);
  const everything = useTemplates({ group: "everything", limit: ROW_CARDS }, rows);
  // The first page of a group or a search: its total, and the cards.
  const gridGroup = search ? undefined : group;
  const first = useTemplates({ group: gridGroup, q: search, limit: PREVIEW_PAGE_SIZE }, !rows);

  const actions: CardActions = {
    browse,
    userId,
    onPreview: (template, index, list) => setPreviewing({ list, index, opened: template }),
    onDuplicate: (templateId) => void duplicateTemplate(templateId).catch(() => undefined),
    onDelete: (templateId) => void deleteTemplate(templateId).catch(() => undefined),
  };
  const renderCard: RenderCard = (template, index, list) => (
    <GalleryCard key={template.id} template={template} index={index} list={list} actions={actions} />
  );

  let content: React.ReactNode;
  let count: number | null = null;
  if (rows) {
    const failed = Boolean(everything.error) && everything.templates.length === 0;
    const waiting = userLoading || groupsLoading || yours.isLoading || everything.isLoading;
    if (!waiting && !failed) count = yours.total + everything.total;
    if (waiting) {
      content = <LoadingTemplates />;
    } else if (failed) {
      content = <FailedTemplates onRetry={() => void revalidateTemplateLists()} />;
    } else if (count === 0) {
      content = (
        <Box sx={fullRowSx}>
          <EmptyState icon={<TemplatesIcon />} title="No templates found" description="No templates available." />
        </Box>
      );
    } else {
      content = (
        <>
          <TemplateRow group="yours" label="Your templates" renderCard={renderCard} onSeeAll={() => setFilter("yours")} />
          {groups.map((item) => (
            <TemplateRow key={item.id} group={item.id} label={item.label} renderCard={renderCard} onSeeAll={() => setFilter(item.id)} />
          ))}
          <TemplateRow group="everything" label="All templates" renderCard={renderCard} onSeeAll={() => setFilter("everything")} />
        </>
      );
    }
  } else {
    const failed = Boolean(first.error) && first.templates.length === 0;
    if (!first.isLoading && !failed) count = first.total;
    if (first.isLoading || userLoading) {
      content = <LoadingTemplates />;
    } else if (failed) {
      content = <FailedTemplates onRetry={() => void first.mutate()} />;
    } else if (first.total === 0) {
      content = (
        <Box sx={fullRowSx}>
          <EmptyState
            icon={<TemplatesIcon />}
            title="No templates found"
            description={search ? "Try another word, or clear the search." : "No templates here yet."}
            action={{ label: search ? "Clear search" : "Show all templates", onClick: () => (search ? setQuery("") : setFilter("all")) }}
          />
        </Box>
      );
    } else {
      const list = { group: gridGroup, q: search || undefined, total: first.total };
      const shownPages = Math.min(pages, Math.ceil(first.total / PREVIEW_PAGE_SIZE));
      const shown = Math.min(shownPages * PREVIEW_PAGE_SIZE, first.total);
      content = (
        <>
          {first.templates.map((template, i) => renderCard(template, i, list))}
          {Array.from({ length: shownPages - 1 }, (_, i) => (
            <TemplatePage key={i + 2} group={list.group} q={list.q} page={i + 2} total={first.total} renderCard={renderCard} />
          ))}
          {first.total > shown && (
            <Box sx={{ ...fullRowSx, display: "flex", flexDirection: "column", alignItems: "center", gap: 1, pt: 1 }}>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                Showing {shown} of {first.total}
              </Typography>
              <Button variant="outlined" color="inherit" sx={{ borderColor: "divider" }} onClick={() => setPages(shownPages + 1)}>
                Show more
              </Button>
            </Box>
          )}
        </>
      );
    }
  }

  const toolbar = (
    <Toolbar
      search={{
        value: query,
        onChange: setQuery,
        placeholder: "Search templates",
        label: "Search templates",
        onClear: () => setQuery(""),
      }}
      filters={{
        label: "Group",
        options: [
          { value: "all", label: "All" },
          { value: "yours", label: "Yours" },
          ...groups.map((item) => ({ value: item.id, label: item.label })),
        ],
        value: group === "everything" ? "all" : group,
        onChange: setFilter,
      }}
    />
  );

  return {
    query,
    setQuery,
    filter: group,
    setFilter,
    count,
    toolbar,
    content: (
      <>
        {content}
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
