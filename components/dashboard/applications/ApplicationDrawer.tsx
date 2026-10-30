"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Drawer,
  IconButton,
  MenuItem,
  Skeleton,
  TextField,
  Typography,
} from "@mui/material";
import {
  Close as CloseIcon,
  DeleteOutline as DeleteIcon,
  FileOpenOutlined as FileOpenIcon,
} from "@mui/icons-material";
import { DatePicker } from "@mui/x-date-pickers/DatePicker";
import { LocalizationProvider } from "@mui/x-date-pickers/LocalizationProvider";
import { AdapterDayjs } from "@mui/x-date-pickers/AdapterDayjs";
import dayjs, { type Dayjs } from "dayjs";
import { format } from "date-fns";
import type {
  Application,
  ApplicationEvent,
  CreateApplicationRequest,
  UpdateApplicationRequest,
} from "@/lib/api/applications";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { thinScrollbarSx } from "@/components/jobs/JobsDialog";
import { JOBS_SELECT_MENU_PROPS, getCvLabel } from "../views/jobs-for-you/components/cvOptions";
import CVPagePreview from "../cv-gallery/CVPagePreview";
import ApplicationForm from "../cv-management/ApplicationForm";
import EditableField from "../cv-management/EditableField";
import { cvPath } from "../cv-management/cvRoutes";
import { ApplicationPriorities, type ApplicationPriority, type ApplicationStatus } from "../cv-management/types";
import { useApplication } from "@/hooks/useApplication";
import { useSnackbar } from "@/hooks/useSnackbar";
import InlineConfirm from "@/components/ui/InlineConfirm";
import { APPLICATION_STATUS_LABELS, APPLICATION_STATUS_ORDER, statusDotColor } from "./applicationStatus";
import { calendarDay } from "./applicationDates";
import { CompanyTile } from "./board/ApplicationBoardCard";

const gutterX = { xs: 2, sm: 2.5 } as const;

/** The panel's header, as tall as the top bar and the chat panel's header. */
export const DRAWER_HEADER_HEIGHT = 56;

/** How wide the panel is from the small breakpoint up (the whole width on a phone). */
export const DRAWER_WIDTH = 520;

const ellipsisSx = { minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } as const;

const PRIORITY_LABELS: Record<ApplicationPriority, string> = {
  [ApplicationPriorities.HIGH]: "High",
  [ApplicationPriorities.MEDIUM]: "Medium",
  [ApplicationPriorities.LOW]: "Low",
};

/** A select's "nothing chosen" value (MUI selects need a string). */
const NONE = "";

/** A select whose empty value is a choice of its own ("Not set", "No CV"): it shows it, under its label. */
const EMPTY_CHOICE_SLOT_PROPS = {
  select: { displayEmpty: true, MenuProps: JOBS_SELECT_MENU_PROPS },
  inputLabel: { shrink: true },
} as const;

/** A small dot of a status colour, before its name. */
export function StatusDot({ status }: { status: ApplicationStatus }) {
  return (
    <Box
      component="span"
      aria-hidden
      sx={{ width: 8, height: 8, mr: 1, borderRadius: "50%", flexShrink: 0, bgcolor: statusDotColor(status) }}
    />
  );
}

const isValidUrl = (value: string) => {
  try {
    new URL(value);
    return true;
  } catch {
    return false;
  }
};

/** "Added as Applied", "Moved from Interviewing to Rejected". */
const describeEvent = ({ from_status, to_status }: ApplicationEvent) =>
  from_status
    ? `Moved from ${APPLICATION_STATUS_LABELS[from_status]} to ${APPLICATION_STATUS_LABELS[to_status]}`
    : `Added as ${APPLICATION_STATUS_LABELS[to_status]}`;

/**
 * The value a select or a date field shows while the server saves it: set at
 * once on a change, and back to the saved value (`saved`, as a string)
 * whenever that changes.
 */
function useDraft<T>(saved: string, toDraft: (saved: string) => T) {
  const [draft, setDraft] = useState(() => toDraft(saved));
  const [lastSaved, setLastSaved] = useState(saved);
  // Adjusted while rendering, React's pattern for state that follows a changed prop.
  if (saved !== lastSaved) {
    setLastSaved(saved);
    setDraft(toDraft(saved));
  }
  return [draft, setDraft] as const;
}

const asIs = (value: string) => value;
const toDay = (day: string): Dayjs | null => (day ? dayjs(day) : null);
/** A picker's value as a Dayjs (the pickers type it for every adapter). */
const asDayjs = (value: Dayjs | Date | null): Dayjs | null => (value === null ? null : dayjs(value));

interface DayFieldProps {
  label: string;
  /** The saved date (ISO), or null. */
  value: string | null;
  /** Without a date it cannot be saved: clearing it puts the saved one back. */
  required?: boolean;
  /** Saves a day ("YYYY-MM-DD") or null; rejects when it could not. */
  onSave: (day: string | null) => Promise<unknown>;
}

/**
 * A date that saves on its own: a day picked in the calendar at once, a
 * typed one on Enter or when focus leaves the field, a cleared one at once.
 */
function DayField({ label, value, required = false, onSave }: DayFieldProps) {
  const savedDay = value ? format(calendarDay(value), "yyyy-MM-dd") : null;
  const [draft, setDraft] = useDraft(savedDay ?? "", toDay);
  const savingRef = useRef<string | null | undefined>(undefined);

  const commit = (next: Dayjs | null) => {
    const day = next && next.isValid() ? next.format("YYYY-MM-DD") : null;
    const keep = () => setDraft(toDay(savedDay ?? ""));
    if ((next && !next.isValid()) || (!day && required)) return keep();
    if (day === savedDay || day === savingRef.current) return;
    savingRef.current = day;
    onSave(day)
      .catch(keep)
      .finally(() => {
        savingRef.current = undefined;
      });
  };

  return (
    <Box
      sx={{ minWidth: 0 }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) commit(draft);
      }}
      onKeyDown={(event) => {
        if (event.key === "Enter") commit(draft);
      }}
    >
      <DatePicker
        label={label}
        value={draft}
        onChange={(next) => setDraft(asDayjs(next))}
        onAccept={(next, context) => {
          if (context.source === "view") commit(asDayjs(next));
        }}
        slotProps={{
          textField: { size: "small", fullWidth: true, required },
          field: required ? undefined : { clearable: true, onClear: () => commit(null) },
        }}
      />
    </Box>
  );
}

/** A section of the drawer: a small heading over its content. */
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const headingId = useId();
  return (
    <Box component="section" aria-labelledby={headingId}>
      <Typography id={headingId} component="h3" variant="subtitle2" sx={{ fontWeight: 600, mb: 1.25 }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function History({ applicationId }: { applicationId: string }) {
  const { application, error, isLoading, refresh } = useApplication(applicationId);
  if (error && !application) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void refresh()}>
            Try again
          </Button>
        }
      >
        Could not load the history.
      </Alert>
    );
  }
  if (isLoading || !application) {
    return (
      <Box aria-busy>
        <Skeleton variant="text" width="50%" />
        <Skeleton variant="text" width="40%" />
      </Box>
    );
  }
  const { events } = application;
  return (
    <Box component="ol" sx={{ listStyle: "none", m: 0, p: 0 }}>
      {events.map((event, index) => (
        <Box
          component="li"
          key={event.id}
          sx={{ position: "relative", display: "flex", gap: 1.5, pb: index < events.length - 1 ? 2 : 0 }}
        >
          {/* The dot of the status it went to, joined to the next one by a line. */}
          <Box
            aria-hidden
            sx={{
              width: 10,
              height: 10,
              mt: 0.625,
              borderRadius: "50%",
              flexShrink: 0,
              bgcolor: statusDotColor(event.to_status),
            }}
          />
          {index < events.length - 1 && (
            <Box
              aria-hidden
              sx={{ position: "absolute", left: 4.5, top: 18, bottom: 2, width: "1px", bgcolor: "divider" }}
            />
          )}
          <Box sx={{ minWidth: 0 }}>
            <Typography variant="body2">{describeEvent(event)}</Typography>
            <Typography variant="caption" color="text.secondary">
              {format(new Date(event.created_at), "MMM d, yyyy, h:mm a")}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** The panel's 56px header: what it shows (an optional tile, a title and a muted line) and Close. */
function PanelHeader({
  titleId,
  title,
  subtitle,
  tile,
  closeLabel,
  onClose,
}: {
  titleId?: string;
  title: string;
  subtitle?: string;
  tile?: React.ReactNode;
  closeLabel: string;
  onClose: () => void;
}) {
  return (
    <Box
      sx={{
        display: "flex",
        alignItems: "center",
        gap: 1.25,
        height: DRAWER_HEADER_HEIGHT,
        flexShrink: 0,
        pl: 2,
        pr: 1,
        borderBottom: 1,
        borderColor: "divider",
      }}
    >
      {tile}
      <Box sx={{ flex: 1, minWidth: 0, display: "flex", alignItems: "baseline", gap: 0.75 }}>
        <Typography id={titleId} component="h2" variant="body1" title={title} sx={{ ...ellipsisSx, fontWeight: 600, flexShrink: 0, maxWidth: "70%" }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography variant="body2" color="text.secondary" title={subtitle} sx={ellipsisSx}>
            {subtitle}
          </Typography>
        )}
      </Box>
      <IconButton onClick={onClose} aria-label={closeLabel} size="small" sx={{ color: "text.secondary" }}>
        <CloseIcon fontSize="small" />
      </IconButton>
    </Box>
  );
}

/** The "Sent with" select's value for no CV. */
const NO_CV = "";

/**
 * The empty panel of Add application: the application's fields
 * (`ApplicationForm`) and the CV it was sent with (the page's CV filter
 * picks it at first; its job fills the form), with Cancel and Add
 * application at the foot. On success a snackbar names the company and
 * `onCreated` gets the application; on failure it stays and says so.
 */
function AddApplicationPanel({
  titleId,
  cvs,
  defaultCvId,
  onCreate,
  onCreated,
  onBusyChange,
  onClose,
}: {
  titleId: string;
  cvs: readonly CvMetadata[] | undefined;
  defaultCvId: string | null;
  onCreate: (request: CreateApplicationRequest) => Promise<Application>;
  onCreated: (application: Application) => void;
  /** Tells the drawer while a request is in flight, so Escape and a click beside it don't close the panel. */
  onBusyChange: (busy: boolean) => void;
  onClose: () => void;
}) {
  const formId = useId();
  const { showSnackbar } = useSnackbar();
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    onBusyChange(busy);
    return () => onBusyChange(false);
  }, [busy, onBusyChange]);
  const [cvId, setCvId] = useState(defaultCvId ?? NO_CV);
  const defaultCv = defaultCvId ? cvs?.find((cv) => cv.id === defaultCvId) : undefined;

  const submit = async (data: CreateApplicationRequest) => {
    setBusy(true);
    try {
      const created = await onCreate({ ...data, ...(cvId ? { cv_id: cvId } : {}) });
      showSnackbar(`Added ${data.company_name}`, "success");
      onCreated(created);
    } catch {
      showSnackbar("Could not add the application. Please try again.", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PanelHeader titleId={titleId} title="Add application" closeLabel="Close Add application" onClose={onClose} />
      <Box sx={[{ flex: 1, minHeight: 0, overflowY: "auto", px: gutterX, pt: 2.5, pb: 3 }, thinScrollbarSx]}>
        <Typography variant="body2" color="text.secondary" sx={{ mb: 2.5 }}>
          A job you applied to, and how it is going.
        </Typography>
        <ApplicationForm
          id={formId}
          onSubmit={(data) => void submit(data)}
          // Sent with the filtered CV: its job fills the form, as it did on the CV's own page.
          initialData={{
            company_name: defaultCv?.company_name,
            job_title: defaultCv?.job_title,
            application_url: defaultCv?.job_post_url,
          }}
        >
          <TextField
            select
            fullWidth
            label="Sent with"
            value={cvId}
            onChange={(event) => setCvId(event.target.value)}
            helperText="The CV you applied with, if any"
            // "No CV" is a choice of its own: it shows, under the label.
            slotProps={EMPTY_CHOICE_SLOT_PROPS}
          >
            <MenuItem value={NO_CV}>No CV</MenuItem>
            {(cvs ?? []).map((cv) => (
              <MenuItem key={cv.id} value={cv.id}>
                {getCvLabel(cv)}
              </MenuItem>
            ))}
          </TextField>
        </ApplicationForm>
      </Box>
      <Box
        sx={{
          display: "flex",
          justifyContent: "flex-end",
          gap: 1,
          flexShrink: 0,
          px: gutterX,
          py: 1.5,
          borderTop: 1,
          borderColor: "divider",
        }}
      >
        <Button color="inherit" onClick={onClose} disabled={busy}>
          Cancel
        </Button>
        <Button type="submit" form={formId} variant="contained" disabled={busy}>
          {busy ? "Adding..." : "Add application"}
        </Button>
      </Box>
    </>
  );
}

export interface ApplicationDrawerProps {
  /** The application shown (the URL's `application`), or null when closed. */
  applicationId: string | null;
  /** The list's copy of it, shown at once; the drawer loads its history. */
  application: Application | undefined;
  /** The user's CVs, for "Sent with". */
  cvs: readonly CvMetadata[] | undefined;
  onClose: () => void;
  /** A status change (optimistic, `moveApplication`). */
  onMove: (id: string, status: ApplicationStatus) => void;
  /** Saves fields; rejects when it could not (the field then shows its saved value). */
  onUpdate: (id: string, request: UpdateApplicationRequest) => Promise<unknown>;
  /** Deletes it once the drawer's inline confirm says so; resolves to whether it was deleted. */
  onDelete: (application: Application) => Promise<boolean>;
  /** The empty Add application panel is open (an open application takes its place). */
  adding?: boolean;
  /** "Sent with" starts on this CV (the page's CV filter), else on No CV. */
  defaultCvId?: string | null;
  /** Saves a new application (`POST /applications`); rejects when it could not. */
  onCreate?: (request: CreateApplicationRequest) => Promise<Application>;
  /** A new application was saved: the page opens it here. */
  onCreated?: (application: Application) => void;
  /** Closes the Add application panel. */
  onCancelAdd?: () => void;
}

const rejectCreate = () => Promise.reject(new Error("Adding is not available here"));

/**
 * ApplicationDrawer Component
 *
 * One application, in a panel on the right (520px, the whole width on a
 * phone) that slides over the page without dimming it: a 56px header with
 * the company's tile, the company and the job title, and Close; then its
 * status (a change moves it on the board at once) and priority; its dates,
 * job fields and notes, each saved on its own (text fields as the CV's job
 * details: click, edit, Enter); the CV it was sent with (or none), with that
 * CV's page and Open CV; its history of status changes; Delete, confirmed in
 * place. Opened from a card, the URL keeps it (`?application=<id>`), so Back
 * closes it. With `adding` and no application open, the panel is the empty
 * Add application form instead (`AddApplicationPanel`).
 */
export default function ApplicationDrawer({
  applicationId,
  application,
  cvs,
  onClose,
  onMove,
  onUpdate,
  onDelete,
  adding = false,
  defaultCvId = null,
  onCreate = rejectCreate,
  onCreated,
  onCancelAdd,
}: ApplicationDrawerProps) {
  const router = useRouter();
  const titleId = useId();
  // An open application takes the place of the add form; closing, the panel keeps what it showed.
  const modeRef = useRef<"add" | "application">("application");
  if (applicationId !== null) modeRef.current = "application";
  else if (adding) modeRef.current = "add";
  const mode = modeRef.current;
  const open = applicationId !== null || adding;
  const addingBusyRef = useRef(false);
  const setAddingBusy = useCallback((busy: boolean) => {
    addingBusyRef.current = busy;
  }, []);
  const { showSnackbar } = useSnackbar();
  const { application: detail, error } = useApplication(applicationId);
  const current = application ?? detail;
  // Keeps the last application on screen while the drawer slides out.
  const lastRef = useRef<Application | null>(null);
  if (current) lastRef.current = current;
  const shown = current ?? (applicationId === null ? lastRef.current : null);

  const [priority, setPriority] = useDraft(shown?.priority ?? NONE, asIs);
  const [cvId, setCvId] = useDraft(shown?.cv_metadata_id ?? NONE, asIs);

  // Deleted elsewhere, or never the user's: nothing to show.
  const missing = applicationId !== null && !current && Boolean(error);

  // Delete asks inline, under its button; the confirm belongs to the application it was opened for.
  const deleteButtonRef = useRef<HTMLButtonElement>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const confirmingDelete = Boolean(shown) && confirmDeleteId === shown?.id;

  const confirmDelete = async () => {
    if (!shown || deleting) return;
    setDeleting(true);
    const deleted = await onDelete(shown);
    setDeleting(false);
    if (deleted) setConfirmDeleteId(null);
  };

  const save = async (request: UpdateApplicationRequest, what: string) => {
    if (!shown) return;
    try {
      await onUpdate(shown.id, request);
    } catch (saveError) {
      showSnackbar(`Could not save the ${what}. Please try again.`, "error");
      throw saveError;
    }
  };

  /** For a text field: empty clears it. */
  const saveText = (field: "job_title" | "source" | "contact_person" | "notes", what: string) => (value: string) =>
    save({ [field]: value.trim() || null }, what);

  const saveCompany = async (value: string) => {
    if (!value.trim()) {
      showSnackbar("An application needs a company.", "error");
      throw new Error("Company required");
    }
    await save({ company_name: value.trim() }, "company");
  };

  const saveUrl = async (value: string) => {
    const url = value.trim();
    if (url && !isValidUrl(url)) {
      showSnackbar("Enter the posting's full link, starting with https://", "error");
      throw new Error("Invalid URL");
    }
    await save({ application_url: url || null }, "posting link");
  };

  /** Closes it, unless the add form is saving; a text field being edited loses focus first, so what was typed is saved. */
  const close = () => {
    if (mode === "add" && addingBusyRef.current) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    if (mode === "add") onCancelAdd?.();
    else onClose();
  };

  const sentWith = shown?.cv_metadata_id ? cvs?.find((cv) => cv.id === shown.cv_metadata_id) : undefined;
  // The CV it was sent with stays offered, even when it is not among the CVs loaded.
  const cvOptions = (cvs ?? []).map((cv) => ({ id: cv.id, name: getCvLabel(cv) }));
  if (shown?.cv && !cvOptions.some((cv) => cv.id === shown.cv?.id)) {
    cvOptions.unshift({ id: shown.cv.id, name: shown.cv.cv_name?.trim() || "Untitled CV" });
  }

  return (
    <Drawer
      anchor="right"
      open={open}
      onClose={close}
      // The page puts focus back on the application's card (or Add application), wherever it is now.
      disableRestoreFocus
      slotProps={{
        // A panel over the page, which stays in view: a click beside it closes it.
        backdrop: { invisible: true },
        paper: {
          role: "dialog",
          "aria-labelledby": mode === "add" || shown ? titleId : undefined,
          "aria-label": mode === "add" || shown ? undefined : "Application details",
          sx: (theme) => ({
            display: "flex",
            flexDirection: "column",
            width: { xs: "100%", sm: DRAWER_WIDTH },
            maxWidth: "100%",
            bgcolor: "background.default",
            backgroundImage: "none",
            borderLeft: 1,
            borderColor: "divider",
            borderRadius: 0,
            boxShadow: theme.tokens.shadow.lg,
          }),
        },
      }}
    >
      {mode === "add" ? (
        <AddApplicationPanel
          titleId={titleId}
          cvs={cvs}
          defaultCvId={defaultCvId}
          onCreate={onCreate}
          onCreated={(created) => onCreated?.(created)}
          onBusyChange={setAddingBusy}
          onClose={close}
        />
      ) : !shown ? (
        <>
          <PanelHeader title="Application" closeLabel="Close application details" onClose={close} />
          <Box sx={{ px: gutterX, py: 3 }}>
            {missing ? (
              <Alert severity="info">This application no longer exists. It may have been deleted.</Alert>
            ) : (
              <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
                <CircularProgress aria-label="Loading the application" />
              </Box>
            )}
          </Box>
        </>
      ) : (
        // Keyed by application: a field being edited never carries its text to another one.
        <LocalizationProvider key={shown.id} dateAdapter={AdapterDayjs}>
          {/* The 56px header: tile, company, job title and Close; status and priority under it. */}
          <PanelHeader
            titleId={titleId}
            title={shown.company_name}
            subtitle={shown.job_title || "No job title"}
            tile={<CompanyTile name={shown.company_name} />}
            closeLabel="Close application details"
            onClose={close}
          />
          <Box sx={{ px: gutterX, py: 2, borderBottom: 1, borderColor: "divider", flexShrink: 0 }}>
            <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5 }}>
              <TextField
                select
                size="small"
                label="Status"
                value={shown.status}
                onChange={(event) => onMove(shown.id, event.target.value as ApplicationStatus)}
                slotProps={{ select: { MenuProps: JOBS_SELECT_MENU_PROPS } }}
                sx={{ flex: "1 1 180px", maxWidth: { sm: 240 } }}
              >
                {APPLICATION_STATUS_ORDER.map((status) => (
                  <MenuItem key={status} value={status}>
                    <Box sx={{ display: "flex", alignItems: "center" }}>
                      <StatusDot status={status} />
                      {APPLICATION_STATUS_LABELS[status]}
                    </Box>
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                select
                size="small"
                label="Priority"
                value={priority}
                onChange={(event) => {
                  const next = event.target.value;
                  setPriority(next);
                  save({ priority: (next || null) as ApplicationPriority | null }, "priority").catch(() =>
                    setPriority(shown.priority ?? NONE)
                  );
                }}
                slotProps={EMPTY_CHOICE_SLOT_PROPS}
                sx={{ flex: "1 1 140px", maxWidth: { sm: 180 } }}
              >
                <MenuItem value={NONE}>Not set</MenuItem>
                {Object.entries(PRIORITY_LABELS).map(([value, label]) => (
                  <MenuItem key={value} value={value}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
            </Box>
          </Box>

          <Box
            sx={[
              {
                flex: 1,
                minHeight: 0,
                overflowY: "auto",
                px: gutterX,
                pt: 2.5,
                pb: 4,
                display: "flex",
                flexDirection: "column",
                gap: 3,
              },
              thinScrollbarSx,
            ]}
          >
            <Section title="Details">
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2, mb: 1.5 }}>
                <DayField
                  label="Applied on"
                  value={shown.application_date}
                  required
                  onSave={(day) => save({ application_date: day ?? undefined }, "date applied")}
                />
                <DayField
                  label="Follow up on"
                  value={shown.follow_up_date}
                  onSave={(day) => save({ follow_up_date: day }, "follow-up date")}
                />
              </Box>
              <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, columnGap: 2, mx: -0.5 }}>
                <EditableField
                  label="Company"
                  value={shown.company_name}
                  onSave={saveCompany}
                  emptyText="No company"
                  saveOnBlur
                />
                <EditableField
                  saveOnBlur
                  label="Job title"
                  value={shown.job_title ?? ""}
                  onSave={saveText("job_title", "job title")}
                  placeholder="e.g., Senior Software Engineer"
                  emptyText="No job title"
                />
                <EditableField
                  saveOnBlur
                  label="Source"
                  value={shown.source ?? ""}
                  onSave={saveText("source", "source")}
                  placeholder="e.g., LinkedIn, Referral"
                  emptyText="Not set"
                />
                <EditableField
                  saveOnBlur
                  label="Contact person"
                  value={shown.contact_person ?? ""}
                  onSave={saveText("contact_person", "contact person")}
                  placeholder="Recruiter or hiring manager"
                  emptyText="Not set"
                />
                <Box sx={{ gridColumn: "1 / -1" }}>
                  <EditableField
                    saveOnBlur
                    label="Posting link"
                    value={shown.application_url ?? ""}
                    onSave={saveUrl}
                    placeholder="https://..."
                    emptyText="No link"
                    isUrl
                  />
                </Box>
                <Box sx={{ gridColumn: "1 / -1" }}>
                  <EditableField
                    saveOnBlur
                    label="Notes"
                    value={shown.notes ?? ""}
                    onSave={saveText("notes", "notes")}
                    placeholder="Anything to remember about this application"
                    emptyText="No notes"
                    multiline
                    rows={4}
                  />
                </Box>
              </Box>
            </Section>

            <Section title="Sent with">
              <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start" }}>
                {sentWith && (
                  <Box sx={{ p: 1, bgcolor: "action.hover", borderRadius: 1, flexShrink: 0 }}>
                    <CVPagePreview cv={sentWith} size="small" sx={{ width: 64 }} />
                  </Box>
                )}
                <Box sx={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 1.5 }}>
                  <TextField
                    select
                    size="small"
                    label="CV"
                    value={cvId}
                    onChange={(event) => {
                      const next = event.target.value;
                      setCvId(next);
                      save({ cv_id: next || null }, "CV").catch(() => setCvId(shown.cv_metadata_id ?? NONE));
                    }}
                    slotProps={EMPTY_CHOICE_SLOT_PROPS}
                    sx={{ maxWidth: 360 }}
                  >
                    <MenuItem value={NONE}>No CV</MenuItem>
                    {cvOptions.map((cv) => (
                      <MenuItem key={cv.id} value={cv.id}>
                        {cv.name}
                      </MenuItem>
                    ))}
                  </TextField>
                  {shown.cv_metadata_id && (
                    <Box>
                      <Button
                        variant="outlined"
                        color="inherit"
                        startIcon={<FileOpenIcon />}
                        onClick={() => router.push(cvPath(shown.cv_metadata_id as string))}
                        sx={{ borderColor: "divider", height: 36 }}
                      >
                        Open CV
                      </Button>
                    </Box>
                  )}
                </Box>
              </Box>
            </Section>

            <Section title="History">
              <History applicationId={shown.id} />
            </Section>

            <Box sx={{ pt: 1, borderTop: 1, borderColor: "divider" }}>
              <Button
                ref={deleteButtonRef}
                color="error"
                startIcon={<DeleteIcon />}
                onClick={() => setConfirmDeleteId(shown.id)}
                sx={{ mt: 1.5, ml: -1 }}
              >
                Delete application
              </Button>
              {confirmingDelete && (
                <Box sx={{ mt: 1 }}>
                  <InlineConfirm
                    label={`Delete the application to ${shown.company_name}?`}
                    tone="error"
                    onClose={() => !deleting && setConfirmDeleteId(null)}
                    returnFocusRef={deleteButtonRef}
                    actions={
                      <>
                        <Button
                          variant="outlined"
                          size="small"
                          color="error"
                          onClick={() => void confirmDelete()}
                          // Not disabled, so focus stays on it while the delete is on its way.
                          aria-disabled={deleting || undefined}
                          startIcon={deleting ? <CircularProgress size={14} color="inherit" /> : undefined}
                        >
                          Delete
                        </Button>
                        <Button size="small" color="inherit" onClick={() => setConfirmDeleteId(null)} disabled={deleting}>
                          Keep
                        </Button>
                      </>
                    }
                  >
                    <Typography variant="body2">Its history goes with it. You can&apos;t undo this.</Typography>
                  </InlineConfirm>
                </Box>
              )}
            </Box>
          </Box>
        </LocalizationProvider>
      )}
    </Drawer>
  );
}
