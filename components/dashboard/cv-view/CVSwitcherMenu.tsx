"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
import useSWR from "swr";
import { useTranslations } from "next-intl";
import { Box, ButtonBase, Divider, IconButton, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
import { Check as CheckIcon, Close as CloseIcon, ExpandMore as ExpandMoreIcon } from "@mui/icons-material";
import type { CvMetadata } from "./types/cv.types";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import { fetcherCvs } from "@/lib/swrFetchers";
import { useActiveDocumentStore } from "@/store/activeDocumentStore";
import { useCVManagementStore } from "@/store/cvManagementStore";
import { useCvViewStore } from "@/store/cvViewStore";
import { MY_CVS_PATH, cvPath } from "../cv-management/cvRoutes";

const ellipsisSx = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

export interface CVSwitcherMenuProps {
  /** The CV the workspace shows; left out on the CVs gallery's crumb. */
  cvId?: string;
  /** The crumb's text: the CV's name, or the gallery's. */
  label: string;
}

/**
 * CVSwitcherMenu Component
 *
 * The last breadcrumb of a CV workspace: the CV's name with a small chevron,
 * opening a menu of the CVs opened this session (the current one checked) to
 * switch between them, each with an × (or Delete) that closes it, then Close
 * this CV (the next open one shows, or All CVs) and, with more than one open,
 * Close all.
 *
 * Without `cvId` it is the CVs gallery's crumb: while CVs are open the same
 * menu lists them (none checked, no Close this CV), so they stay reachable
 * from the gallery; with none open it is the plain crumb.
 */
export default function CVSwitcherMenu({ cvId, label }: CVSwitcherMenuProps) {
  const t = useTranslations("cv.switcher");
  const router = useRouter();
  const menuId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  /** The menu item to focus once a closed CV's item is gone. */
  const focusIndexRef = useRef<number | null>(null);
  const openCvIds = useCvViewStore((state) => state.openCvIds);
  const closeCvTab = useCvViewStore((state) => state.closeCvTab);
  const clearAllTabs = useCvViewStore((state) => state.clearAllTabs);
  const setActiveDocument = useActiveDocumentStore((state) => state.setActiveDocument);
  const clearActiveDocument = useActiveDocumentStore((state) => state.clearActiveDocument);
  const setSelectedCv = useCVManagementStore((state) => state.setSelectedCv);
  const { data: cvs } = useSWR<CvMetadata[]>(CV_LIST_KEY, fetcherCvs);

  // The current CV is always listed, even before the page records it as open. Once the CV list
  // loads, an open CV it does not have (deleted elsewhere) is left out; the gallery waits for it.
  const ids = (!cvId || openCvIds.includes(cvId) ? openCvIds : [...openCvIds, cvId]).filter((id) =>
    cvs ? id === cvId || cvs.some((cv) => cv.id === id) : Boolean(cvId)
  );
  const nameOf = (id: string) => (id === cvId ? label : cvs?.find((cv) => cv.id === id)?.cv_name || t("untitledCv"));
  const close = () => setAnchor(null);

  // Focus stays in the menu when an item goes: on the item now in its place, or the one above it.
  useEffect(() => {
    const index = focusIndexRef.current;
    if (index === null || !anchor) return;
    focusIndexRef.current = null;
    const items = document.getElementById(menuId)?.querySelectorAll<HTMLElement>('[role^="menuitem"]');
    items?.[Math.min(index, ids.length - 1)]?.focus();
  }, [anchor, ids.length, menuId]);

  const switchTo = (id: string) => {
    close();
    if (id !== cvId) router.push(cvPath(id));
  };

  const closeThis = () => {
    if (!cvId) return;
    close();
    const next = closeCvTab(cvId);
    if (next) {
      setActiveDocument(next, "cv");
      setSelectedCv(next);
      router.push(cvPath(next));
    } else {
      clearActiveDocument();
      setSelectedCv(null);
      router.push(MY_CVS_PATH);
    }
  };

  /** Closes one open CV from its item; the current one closes as Close this CV does. */
  const closeOne = (id: string, index: number) => {
    if (id === cvId) {
      closeThis();
      return;
    }
    if (ids.length === 1) close();
    else focusIndexRef.current = index;
    closeCvTab(id);
  };

  const closeAll = () => {
    close();
    clearAllTabs();
    clearActiveDocument();
    setSelectedCv(null);
    if (cvId) router.push(MY_CVS_PATH);
  };

  if (!cvId && ids.length === 0) {
    return (
      <Box component="span" sx={{ color: "text.primary", fontWeight: 500 }}>
        {label}
      </Box>
    );
  }

  return (
    <>
      <ButtonBase
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={(theme) => ({
          // Shrinks with its crumb (a flex row), the label ellipsized.
          minWidth: 0,
          gap: 0.25,
          px: 0.5,
          mx: -0.5,
          borderRadius: `${theme.tokens.radius.sm}px`,
          font: "inherit",
          color: "text.primary",
          transition: `background-color ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
          "&:hover": { bgcolor: "background.alternate" },
          "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 1 },
        })}
      >
        <Box component="span" sx={{ ...ellipsisSx, fontWeight: 500 }}>
          {label}
        </Box>
        <ExpandMoreIcon
          aria-hidden
          sx={(theme) => ({
            fontSize: theme.typography.body1.fontSize,
            flexShrink: 0,
            color: "text.secondary",
            transition: `transform ${theme.tokens.motion.fast}ms ${theme.tokens.motion.easing}`,
            transform: anchor ? "rotate(180deg)" : "none",
          })}
        />
      </ButtonBase>
      <Menu
        id={menuId}
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={close}
        anchorOrigin={{ vertical: "bottom", horizontal: "left" }}
        transformOrigin={{ vertical: "top", horizontal: "left" }}
        slotProps={{
          paper: { sx: { mt: 0.5, minWidth: 220, maxWidth: 320 } },
          list: { "aria-label": t("openCvs"), dense: true },
        }}
      >
        {ids.map((id, index) => {
          const name = nameOf(id);
          return (
            <MenuItem
              key={id}
              // Named by the CV alone, not by its close button too.
              aria-label={name}
              aria-keyshortcuts="Delete"
              {...(cvId ? { role: "menuitemradio", "aria-checked": id === cvId } : {})}
              selected={id === cvId}
              onClick={() => switchTo(id)}
              onKeyDown={(event) => {
                if (event.key !== "Delete" && event.key !== "Backspace") return;
                event.preventDefault();
                closeOne(id, index);
              }}
              sx={{ pr: 0.5 }}
            >
              {cvId && <ListItemIcon>{id === cvId && <CheckIcon fontSize="small" />}</ListItemIcon>}
              <ListItemText slotProps={{ primary: { sx: ellipsisSx } }}>{name}</ListItemText>
              <IconButton
                size="small"
                tabIndex={-1}
                aria-label={t("closeCv", { name })}
                onClick={(event) => {
                  event.stopPropagation();
                  closeOne(id, index);
                }}
                sx={{ ml: 1, p: 0.25, color: "text.secondary", "&:hover": { color: "text.primary" } }}
              >
                <CloseIcon sx={(theme) => ({ fontSize: theme.typography.body2.fontSize })} />
              </IconButton>
            </MenuItem>
          );
        })}
        {(cvId || ids.length > 1) && <Divider />}
        {cvId && (
          <MenuItem onClick={closeThis}>
            <ListItemIcon>
              <CloseIcon fontSize="small" />
            </ListItemIcon>
            <ListItemText>{t("closeThis")}</ListItemText>
          </MenuItem>
        )}
        {ids.length > 1 && (
          <MenuItem onClick={closeAll}>
            {cvId && <ListItemIcon />}
            <ListItemText>{t("closeAll")}</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
