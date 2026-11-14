"use client";

import React, { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Divider, ListSubheader, Menu } from "@mui/material";
import { DeleteOutlined as DeleteIcon, DriveFileMoveOutlined as MoveIcon } from "@mui/icons-material";
import type { ApplicationStatus } from "../../cv-management/types";
import { jobsPaperSx } from "@/components/jobs/JobsDialog";
import {
  BarAction,
  BulkActionBar,
  BulkDeleteConfirm,
  useBulkDeleteConfirm,
  useCompactBar,
} from "../../cv-gallery/CVBulkActionBar";
import { MoveToItem } from "../board/ApplicationBoardCard";
import { DROP_TARGETS } from "../board/boardColumns";

export interface ApplicationsBulkBarProps {
  /** How many rows are selected. */
  count: number;
  /** A bulk request runs: the bar shows it and waits. */
  running: boolean;
  onMove: (status: ApplicationStatus) => void;
  /** Deletes the selected applications (the bar has confirmed it). */
  onDelete: () => void;
  onClear: () => void;
  /** The "Move to" button, where focus comes back after a move that left rows selected. */
  moveButtonRef?: React.Ref<HTMLButtonElement>;
}

/**
 * ApplicationsBulkBar Component
 *
 * The list's selection bar (`BulkActionBar`, as in My CVs): Clear, "N
 * selected", Move to (a menu of every status, opening upwards) and Delete,
 * which asks in the bar first ("Delete 3 applications? Delete / Keep").
 * While a request runs it shows progress and every button waits.
 */
export default function ApplicationsBulkBar({
  count,
  running,
  onMove,
  onDelete,
  onClear,
  moveButtonRef,
}: ApplicationsBulkBarProps) {
  const t = useTranslations("app.applications");
  const compact = useCompactBar();
  const [menuAnchor, setMenuAnchor] = useState<HTMLElement | null>(null);
  const menuId = useId();
  const confirm = useBulkDeleteConfirm();
  const action = { disabled: running, compact };

  return (
    <>
      <BulkActionBar label={t("bulkBar.label")} count={count} disabled={running} busy={running} onClear={onClear}>
        {confirm.confirming ? (
          <BulkDeleteConfirm
            question={t("bulkBar.deleteQuestion", { count })}
            note={t("bulkBar.deleteNote", { count })}
            onDelete={() => {
              confirm.close();
              onDelete();
            }}
            onKeep={confirm.keep}
          />
        ) : (
          <>
            <BarAction
              label={t("bulkBar.moveTo")}
              icon={<MoveIcon fontSize="small" />}
              onClick={(event) => setMenuAnchor(event.currentTarget)}
              menu={{ id: menuId, open: Boolean(menuAnchor) }}
              buttonRef={moveButtonRef}
              {...action}
            />
            <Divider orientation="vertical" flexItem sx={{ my: 0.75, mx: 0.5 }} />
            <BarAction
              label={t("bulkBar.delete")}
              icon={<DeleteIcon fontSize="small" />}
              onClick={confirm.ask}
              color="error"
              buttonRef={confirm.deleteButtonRef}
              {...action}
            />
          </>
        )}
      </BulkActionBar>
      <Menu
        id={menuId}
        anchorEl={menuAnchor}
        open={Boolean(menuAnchor)}
        onClose={() => setMenuAnchor(null)}
        anchorOrigin={{ vertical: "top", horizontal: "left" }}
        transformOrigin={{ vertical: "bottom", horizontal: "left" }}
        slotProps={{
          paper: { sx: { ...jobsPaperSx, mt: -0.5, minWidth: 200 } },
          list: { "aria-label": t("bulkBar.moveMenu", { count }) },
        }}
      >
        <ListSubheader sx={{ lineHeight: "32px", bgcolor: "transparent" }}>{t("bulkBar.moveTo")}</ListSubheader>
        {DROP_TARGETS.map((status) => (
          <MoveToItem
            key={status}
            status={status}
            onClick={() => {
              setMenuAnchor(null);
              onMove(status);
            }}
          />
        ))}
      </Menu>
    </>
  );
}
