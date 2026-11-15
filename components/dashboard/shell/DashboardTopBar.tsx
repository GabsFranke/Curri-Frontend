"use client";

import { useTranslations } from "next-intl";
import { Link } from "@/i18n/navigation";
import { usePathname } from "@/i18n/navigation";
import useSWR from "swr";
import Box from "@mui/material/Box";
import ButtonBase from "@mui/material/ButtonBase";
import CircularProgress from "@mui/material/CircularProgress";
import ChatBubbleOutlineRounded from "@mui/icons-material/ChatBubbleOutlineRounded";
import ChatBubbleRounded from "@mui/icons-material/ChatBubbleRounded";
import Typography from "@mui/material/Typography";

import UserProfileMenu from "@/components/common/UserProfileMenu";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import { useCurriRunStatus } from "@/hooks/useCurriRunStatus";
import { useTemplateData } from "@/hooks/useTemplateData";
import { fetcherCvs } from "@/lib/swrFetchers";
import { useUiStore } from "@/store/uiStore";
import CVSwitcherMenu from "@/components/dashboard/cv-view/CVSwitcherMenu";
import CurriMark from "./CurriMark";
import { SHELL_PATHS, getShellRoute, type ShellRoute } from "./shellRoutes";

export const TOP_BAR_HEIGHT = 56;

/** The id of the chat toggle, so the chat panel can hand focus back to it. */
export const CHAT_TOGGLE_ID = "curri-chat-toggle";

/** Out of the layout but read by screen readers. */
const visuallyHidden = {
  border: 0,
  clip: "rect(0 0 0 0)",
  height: "1px",
  width: "1px",
  margin: "-1px",
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
} as const;

interface Crumb {
  label: string;
  href?: string;
  /** A CV workspace's crumb: its menu switches between the open CVs. */
  cvId?: string;
  /** The CVs gallery's crumb: a menu of the open CVs while any is open. */
  openCvs?: boolean;
}

/** The name of the CV or template a workspace edits (null until it loads). */
function useWorkspaceName(route: ShellRoute): string | null {
  const t = useTranslations("app.shell");
  const cvId = route.isWorkspace && route.section === "cvs" ? route.entityId : null;
  const templateId = route.isWorkspace && route.section === "templates" ? route.entityId : null;
  const { data: cvs } = useSWR<CvMetadata[]>(cvId ? CV_LIST_KEY : null, fetcherCvs);
  const { template } = useTemplateData(templateId);
  if (cvId) {
    const cv = cvs?.find((item) => item.id === cvId);
    return cv ? cv.cv_name || t("topBar.untitledCv") : null;
  }
  return template?.name ?? null;
}

function useCrumbs(): Crumb[] {
  const t = useTranslations("app.shell");
  const route = getShellRoute(usePathname() ?? "");
  const name = useWorkspaceName(route);
  if (!route.section) return [];
  const section = { label: t(`sections.${route.section}`), href: SHELL_PATHS[route.section] };
  if (route.pageLabel) return [section, { label: route.section === "cvs" ? t("pages.newCv") : t("pages.newTemplate") }];
  if (!route.isWorkspace) return [{ label: section.label, openCvs: route.section === "cvs" }];
  if (!name) return [{ label: section.label }];
  return [section, { label: name, cvId: route.section === "cvs" ? (route.entityId ?? undefined) : undefined }];
}

function Breadcrumbs({ crumbs }: { crumbs: Crumb[] }) {
  const t = useTranslations("app.shell");
  return (
    <Box component="nav" aria-label={t("topBar.breadcrumb")} sx={{ minWidth: 0 }}>
      <Typography
        component="ol"
        variant="body2"
        sx={{
          color: "text.secondary",
          display: "flex",
          m: 0,
          p: 0,
          listStyle: "none",
          whiteSpace: "nowrap",
          minWidth: 0
        }}>
        {crumbs.map((crumb, index) => {
          const last = index === crumbs.length - 1;
          const menu = last && (crumb.cvId || crumb.openCvs);
          return (
            <Box
              component="li"
              key={index}
              aria-current={last ? "page" : undefined}
              // A menu crumb ellipsizes its own label, so its focus ring is not clipped here. Only
              // the last crumb gives up width: the section's name stays whole.
              sx={
                menu
                  ? { minWidth: 0, display: "flex", alignItems: "center" }
                  : { minWidth: 0, flexShrink: last ? 1 : 0, overflow: "hidden", textOverflow: "ellipsis" }
              }
            >
              {index > 0 && (
                <Box component="span" aria-hidden="true" sx={{ px: 0.75, flexShrink: 0 }}>
                  /
                </Box>
              )}
              {menu ? (
                <CVSwitcherMenu cvId={crumb.cvId} label={crumb.label} />
              ) : last ? (
                <Box component="span" sx={{ color: "text.primary", fontWeight: 500 }}>
                  {crumb.label}
                </Box>
              ) : (
                <Box component={Link} href={crumb.href ?? ""} sx={{ color: "inherit", textDecoration: "none", "&:hover": { color: "text.primary" } }}>
                  {crumb.label}
                </Box>
              )}
            </Box>
          );
        })}
      </Typography>
    </Box>
  );
}

/** Opens and closes the chat; looks pressed while it is open and, while it is closed, shows what Curri is doing. */
function ChatToggle({ compact }: { compact: boolean }) {
  const t = useTranslations("app.shell");
  const isOpen = useUiStore((state) => state.isChatDrawerOpen);
  const setChatDrawerOpen = useUiStore((state) => state.setChatDrawerOpen);
  const { isRunning, label } = useCurriRunStatus();
  const showStatus = isRunning && !isOpen;

  return (
    <>
      <ButtonBase
        id={CHAT_TOGGLE_ID}
        aria-expanded={isOpen}
        aria-controls="curri-chat"
        onClick={() => setChatDrawerOpen(!isOpen)}
        sx={(theme) => ({
          ml: "auto",
          flexShrink: 0,
          maxWidth: "60%",
          display: "inline-flex",
          alignItems: "center",
          gap: 1,
          height: 36,
          px: 1.5,
          borderRadius: `${theme.tokens.radius.pill}px`,
          border: 1,
          borderColor: isOpen ? "primary.line" : "divider",
          bgcolor: isOpen ? "primary.soft" : "background.paper",
          color: "text.primary",
          transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          "&:hover": { borderColor: "text.secondary" },
          "&:focus-visible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
        })}
      >
        {/* A disclosure for the panel: the visible word is its name and the filled bubble reads as pressed. */}
        {isOpen ? (
          <ChatBubbleRounded data-testid="chat-toggle-icon-open" fontSize="small" sx={{ color: "primary.text" }} />
        ) : (
          <ChatBubbleOutlineRounded data-testid="chat-toggle-icon-closed" fontSize="small" />
        )}
        <Typography variant="body2" component="span" sx={{ fontWeight: 500 }}>
          {t("topBar.chat")}
        </Typography>
        {showStatus && (
          <Box
            component="span"
            data-testid="curri-run-status"
            aria-hidden="true"
            sx={{ display: "inline-flex", alignItems: "center", gap: 0.75, minWidth: 0, color: "text.secondary" }}
          >
            <CircularProgress size={13} thickness={5} />
            {!compact && label && (
              <Typography variant="body2" component="span" noWrap>
                {label}
              </Typography>
            )}
          </Box>
        )}
      </ButtonBase>
      {/* Announced as it changes; kept apart from the button so its name stays put. */}
      <Box component="span" role="status" aria-live="polite" sx={visuallyHidden}>
        {showStatus && label ? t("topBar.working", { label }) : ""}
      </Box>
    </>
  );
}

/**
 * The main column's top bar: breadcrumbs and the chat toggle. `compact` is
 * the phone version, with the logo and the account menu.
 */
export default function DashboardTopBar({ compact = false }: { compact?: boolean }) {
  const t = useTranslations("app.shell");
  const crumbs = useCrumbs();

  return (
    <Box
      component="header"
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.5,
        height: TOP_BAR_HEIGHT,
        flexShrink: 0,
        pl: compact ? 2 : 2.5,
        pr: compact ? 1.5 : 2,
        borderBottom: 1,
        borderColor: "divider",
        bgcolor: "background.default",
      }}
    >
      {compact && (
        <Box component={Link} href="/" aria-label={t("nav.home")} sx={{ display: "flex" }}>
          <CurriMark />
        </Box>
      )}
      <Breadcrumbs crumbs={crumbs} />
      <ChatToggle compact={compact} />
      {compact && (
        <UserProfileMenu />
      )}
    </Box>
  );
}
