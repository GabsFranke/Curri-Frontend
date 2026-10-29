"use client";

import React, { useId, useState } from "react";
import { useRouter } from "next/navigation";
import useSWR from "swr";
import { Box, ButtonBase, Divider, ListItemIcon, ListItemText, Menu, MenuItem } from "@mui/material";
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
  /** The CV the workspace shows. */
  cvId: string;
  /** Its name, as the breadcrumb writes it. */
  label: string;
}

/**
 * CVSwitcherMenu Component
 *
 * The last breadcrumb of a CV workspace: the CV's name with a small chevron,
 * opening a menu of the CVs opened this session (the current one checked) to
 * switch between them, then Close this CV (the next open one shows, or All
 * CVs) and, with more than one open, Close all.
 */
export default function CVSwitcherMenu({ cvId, label }: CVSwitcherMenuProps) {
  const router = useRouter();
  const menuId = useId();
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const openCvIds = useCvViewStore((state) => state.openCvIds);
  const closeCvTab = useCvViewStore((state) => state.closeCvTab);
  const clearAllTabs = useCvViewStore((state) => state.clearAllTabs);
  const setActiveDocument = useActiveDocumentStore((state) => state.setActiveDocument);
  const clearActiveDocument = useActiveDocumentStore((state) => state.clearActiveDocument);
  const setSelectedCv = useCVManagementStore((state) => state.setSelectedCv);
  const { data: cvs } = useSWR<CvMetadata[]>(CV_LIST_KEY, fetcherCvs);

  // The current CV is always listed, even before the page records it as open.
  const ids = openCvIds.includes(cvId) ? openCvIds : [...openCvIds, cvId];
  const nameOf = (id: string) => (id === cvId ? label : cvs?.find((cv) => cv.id === id)?.cv_name || "Untitled CV");
  const close = () => setAnchor(null);

  const switchTo = (id: string) => {
    close();
    if (id !== cvId) router.push(cvPath(id));
  };

  const closeThis = () => {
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

  const closeAll = () => {
    close();
    clearAllTabs();
    clearActiveDocument();
    setSelectedCv(null);
    router.push(MY_CVS_PATH);
  };

  return (
    <>
      <ButtonBase
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        aria-controls={anchor ? menuId : undefined}
        onClick={(event) => setAnchor(event.currentTarget)}
        sx={(theme) => ({
          maxWidth: "100%",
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
        <Box component="span" aria-current="page" sx={{ ...ellipsisSx, fontWeight: 500 }}>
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
          list: { "aria-label": "Open CVs", dense: true },
        }}
      >
        {ids.map((id) => (
          <MenuItem key={id} role="menuitemradio" aria-checked={id === cvId} selected={id === cvId} onClick={() => switchTo(id)}>
            <ListItemIcon>{id === cvId && <CheckIcon fontSize="small" />}</ListItemIcon>
            <ListItemText slotProps={{ primary: { sx: ellipsisSx } }}>{nameOf(id)}</ListItemText>
          </MenuItem>
        ))}
        <Divider />
        <MenuItem onClick={closeThis}>
          <ListItemIcon>
            <CloseIcon fontSize="small" />
          </ListItemIcon>
          <ListItemText>Close this CV</ListItemText>
        </MenuItem>
        {ids.length > 1 && (
          <MenuItem onClick={closeAll}>
            <ListItemIcon />
            <ListItemText>Close all</ListItemText>
          </MenuItem>
        )}
      </Menu>
    </>
  );
}
