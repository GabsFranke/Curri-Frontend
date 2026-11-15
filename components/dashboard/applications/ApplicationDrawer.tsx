"use client";

import { useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { useRouter } from "@/i18n/navigation";
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  MenuItem,
  Skeleton,
  TextField,
  Typography,
} from "@mui/material";
import { DeleteOutlined as DeleteIcon, FileOpenOutlined as FileOpenIcon } from "@mui/icons-material";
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
import CompanyTile from "@/components/jobs/CompanyTile";
import { JOBS_SELECT_MENU_PROPS, getCvLabel } from "../views/jobs-for-you/components/cvOptions";
import CVPagePreview from "../cv-gallery/CVPagePreview";
import ApplicationForm from "../cv-management/ApplicationForm";
import EditableField from "../cv-management/EditableField";
import { cvPath } from "../cv-management/cvRoutes";
import { ApplicationPriorities, type ApplicationPriority, type ApplicationStatus } from "../cv-management/types";
import { useApplication } from "@/hooks/useApplication";
import { useSnackbar } from "@/hooks/useSnackbar";
import InlineConfirm from "@/components/ui/InlineConfirm";
import DetailPanel, { DetailPanelHeader, DetailSection } from "@/components/ui/patterns/DetailPanel";
import { APPLICATION_STATUS_ORDER, statusDotColor, statusLabel } from "./applicationStatus";
import { calendarDay } from "./applicationDates";
import type { ApplicationsT } from "./applicationsT";
import { pickerLocale } from "./pickerLocale";
import { intlLocale } from "@/lib/i18n/format";

const PRIORITIES: ApplicationPriority[] = [
  ApplicationPriorities.HIGH,
  ApplicationPriorities.MEDIUM,
  ApplicationPriorities.LOW,
];

/** What `save` names when it fails: the key of a field in the `drawer.fields` messages. */
type SavedField =
  | "company"
  | "jobTitle"
  | "source"
  | "contactPerson"
  | "notes"
  | "dateApplied"
  | "followUpDate"
  | "postingLink"
  | "priority"
  | "cv";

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
const describeEvent = ({ from_status, to_status }: ApplicationEvent, t: ApplicationsT) =>
  from_status
    ? t("drawer.movedFromTo", { from: statusLabel(from_status, t), to: statusLabel(to_status, t) })
    : t("drawer.addedAs", { status: statusLabel(to_status, t) });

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

function History({ applicationId }: { applicationId: string }) {
  const t = useTranslations("app.applications");
  const locale = useLocale();
  const { application, error, isLoading, refresh } = useApplication(applicationId);
  if (error && !application) {
    return (
      <Alert
        severity="error"
        action={
          <Button color="inherit" size="small" onClick={() => void refresh()}>
            {t("drawer.tryAgain")}
          </Button>
        }
      >
        {t("drawer.historyFailed")}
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
            <Typography variant="body2">{describeEvent(event, t)}</Typography>
            <Typography variant="caption" sx={{ color: "text.secondary" }}>
              {new Intl.DateTimeFormat(intlLocale(locale), {
                month: "short",
                day: "numeric",
                year: "numeric",
                hour: "numeric",
                minute: "2-digit",
              }).format(new Date(event.created_at))}
            </Typography>
          </Box>
        </Box>
      ))}
    </Box>
  );
}

/** The "Sent with" select's value for no CV. */
const NO_CV = "";

/**
 * The body of the Add application panel: the application's fields
 * (`ApplicationForm`, submitted by the Add application button in the panel's
 * footer through `formId`) and the CV it was sent with (the page's CV filter
 * picks it at first; its job fills the form). On success a snackbar names the
 * company and `onCreated` gets the application; on failure it stays and says so.
 */
function AddApplicationForm({
  formId,
  cvs,
  defaultCvId,
  onCreate,
  onCreated,
  onBusyChange,
}: {
  formId: string;
  cvs: readonly CvMetadata[] | undefined;
  defaultCvId: string | null;
  onCreate: (request: CreateApplicationRequest) => Promise<Application>;
  onCreated: (application: Application) => void;
  /** Tells the drawer while a request is in flight, so Escape and a click beside it don't close the panel. */
  onBusyChange: (busy: boolean) => void;
}) {
  const t = useTranslations("app.applications");
  const { showSnackbar } = useSnackbar();
  const [cvId, setCvId] = useState(defaultCvId ?? NO_CV);
  const defaultCv = defaultCvId ? cvs?.find((cv) => cv.id === defaultCvId) : undefined;

  const submit = async (data: CreateApplicationRequest) => {
    onBusyChange(true);
    try {
      const created = await onCreate({ ...data, ...(cvId ? { cv_id: cvId } : {}) });
      showSnackbar(t("drawer.added", { company: data.company_name ?? "" }), "success");
      onCreated(created);
    } catch {
      showSnackbar(t("drawer.addFailed"), "error");
    } finally {
      onBusyChange(false);
    }
  };

  return (
    <Box>
      <Typography
        variant="body2"
        sx={{
          color: "text.secondary",
          mb: 2.5
        }}>
        {t("drawer.addIntro")}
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
          label={t("drawer.sentWith")}
          value={cvId}
          onChange={(event) => setCvId(event.target.value)}
          helperText={t("drawer.sentWithHint")}
          // "No CV" is a choice of its own: it shows, under the label.
          slotProps={EMPTY_CHOICE_SLOT_PROPS}
        >
          <MenuItem value={NO_CV}>{t("drawer.noCv")}</MenuItem>
          {(cvs ?? []).map((cv) => (
            <MenuItem key={cv.id} value={cv.id}>
              {getCvLabel(cv, t("card.untitledCv"))}
            </MenuItem>
          ))}
        </TextField>
      </ApplicationForm>
    </Box>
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
 * One application, in a `DetailPanel` on the right (640px, the whole width
 * on a phone) over the dimmed page: a 56px header with the company's tile,
 * the job title and the company, and Close; under it, in a row that stays
 * in view, its status (a change moves it on the board at once) and priority;
 * then its dates, job fields and notes, each saved on its own (text fields as the CV's job
 * details: click, edit, Enter); the CV it was sent with (or none), with that
 * CV's page and Open CV; its history of status changes; Delete, confirmed in
 * place. Opened from a card, the URL keeps it (`?application=<id>`), so Back
 * closes it. With `adding` and no application open, the panel is the empty
 * Add application form instead (`AddApplicationForm`, Cancel and Add
 * application in the panel's footer).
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
  const t = useTranslations("app.applications");
  const locale = useLocale();
  const router = useRouter();
  const titleId = useId();
  // An open application takes the place of the add form; closing, the panel keeps what it showed.
  const modeRef = useRef<"add" | "application">("application");
  if (applicationId !== null) modeRef.current = "application";
  else if (adding) modeRef.current = "add";
  const mode = modeRef.current;
  const open = applicationId !== null || adding;
  const formId = useId();
  // The add form's request is in flight: Escape and a click beside the panel don't close it.
  const [addBusy, setAddBusy] = useState(false);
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

  const save = async (request: UpdateApplicationRequest, what: SavedField) => {
    if (!shown) return;
    try {
      await onUpdate(shown.id, request);
    } catch (saveError) {
      showSnackbar(t("drawer.saveFailed", { what }), "error");
      throw saveError;
    }
  };

  /** For a text field: empty clears it. */
  const saveText = (field: "job_title" | "source" | "contact_person" | "notes", what: SavedField) => (value: string) =>
    save({ [field]: value.trim() || null }, what);

  const saveCompany = async (value: string) => {
    if (!value.trim()) {
      showSnackbar(t("drawer.companyRequired"), "error");
      throw new Error("Company required");
    }
    await save({ company_name: value.trim() }, "company");
  };

  const saveUrl = async (value: string) => {
    const url = value.trim();
    if (url && !isValidUrl(url)) {
      showSnackbar(t("drawer.invalidLink"), "error");
      throw new Error("Invalid URL");
    }
    await save({ application_url: url || null }, "postingLink");
  };

  /** Closes it, unless the add form is saving; a text field being edited loses focus first, so what was typed is saved. */
  const close = () => {
    if (mode === "add" && addBusy) return;
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    if (mode === "add") onCancelAdd?.();
    else onClose();
  };

  const sentWith = shown?.cv_metadata_id ? cvs?.find((cv) => cv.id === shown.cv_metadata_id) : undefined;
  // The CV it was sent with stays offered, even when it is not among the CVs loaded.
  const cvOptions = (cvs ?? []).map((cv) => ({ id: cv.id, name: getCvLabel(cv, t("card.untitledCv")) }));
  if (shown?.cv && !cvOptions.some((cv) => cv.id === shown.cv?.id)) {
    cvOptions.unshift({ id: shown.cv.id, name: shown.cv.cv_name?.trim() || t("card.untitledCv") });
  }

  // The status and priority selects, in the row under the header.
  const actions = mode !== "add" && shown ? (
    // The top padding keeps the selects' floating labels clear of the header's border.
    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 1.5, pt: 0.75 }}>
      <TextField
        select
        size="small"
        label={t("drawer.status")}
        value={shown.status}
        onChange={(event) => onMove(shown.id, event.target.value as ApplicationStatus)}
        slotProps={{ select: { MenuProps: JOBS_SELECT_MENU_PROPS } }}
        sx={{ flex: "1 1 180px", maxWidth: { sm: 240 } }}
      >
        {APPLICATION_STATUS_ORDER.map((status) => (
          <MenuItem key={status} value={status}>
            <Box sx={{ display: "flex", alignItems: "center" }}>
              <StatusDot status={status} />
              {statusLabel(status, t)}
            </Box>
          </MenuItem>
        ))}
      </TextField>
      <TextField
        select
        size="small"
        label={t("drawer.priority")}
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
        <MenuItem value={NONE}>{t("drawer.notSet")}</MenuItem>
        {PRIORITIES.map((value) => (
          <MenuItem key={value} value={value}>
            {t(`drawer.priorities.${value}`)}
          </MenuItem>
        ))}
      </TextField>
    </Box>
  ) : undefined;

  return (
    <DetailPanel
      open={open}
      onClose={close}
      labelledBy={mode === "add" || shown ? titleId : undefined}
      label={t("drawer.details")}
      // Another application starts at the top of the panel.
      contentKey={mode === "add" ? "add" : (shown?.id ?? null)}
      // The page puts focus back on the application's card (or Add application), wherever it is now.
      disableRestoreFocus
      header={
        mode === "add" ? (
          <DetailPanelHeader titleId={titleId} title={t("drawer.addTitle")} closeLabel={t("drawer.closeAdd")} onClose={close} />
        ) : shown ? (
          <DetailPanelHeader
            titleId={titleId}
            title={shown.job_title || shown.company_name}
            subtitle={shown.job_title ? shown.company_name : undefined}
            tile={<CompanyTile name={shown.company_name} />}
            closeLabel={t("drawer.closeDetails")}
            onClose={close}
          />
        ) : (
          <DetailPanelHeader title={t("drawer.application")} closeLabel={t("drawer.closeDetails")} onClose={close} />
        )
      }
      actions={actions}
      footer={
        mode === "add" ? (
          <>
            <Button color="inherit" onClick={close} disabled={addBusy}>
              {t("drawer.cancel")}
            </Button>
            <Button type="submit" form={formId} variant="contained" disabled={addBusy}>
              {addBusy ? t("drawer.adding") : t("drawer.addTitle")}
            </Button>
          </>
        ) : undefined
      }
    >
      {mode === "add" ? (
        <AddApplicationForm
          formId={formId}
          cvs={cvs}
          defaultCvId={defaultCvId}
          onCreate={onCreate}
          onCreated={(created) => onCreated?.(created)}
          onBusyChange={setAddBusy}
        />
      ) : !shown ? (
        missing ? (
          <Alert severity="info">{t("drawer.missing")}</Alert>
        ) : (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress aria-label={t("drawer.loading")} />
          </Box>
        )
      ) : (
        // Keyed by application: a field being edited never carries its text to another one.
        <LocalizationProvider key={shown.id} dateAdapter={AdapterDayjs} {...pickerLocale(locale)}>
          <DetailSection title={t("drawer.sectionDetails")}>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, gap: 2, mb: 1.5 }}>
              <DayField
                label={t("drawer.appliedOn")}
                value={shown.application_date}
                required
                onSave={(day) => save({ application_date: day ?? undefined }, "dateApplied")}
              />
              <DayField
                label={t("drawer.followUpOn")}
                value={shown.follow_up_date}
                onSave={(day) => save({ follow_up_date: day }, "followUpDate")}
              />
            </Box>
            <Box sx={{ display: "grid", gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(2, minmax(0, 1fr))" }, columnGap: 2, mx: -0.5 }}>
              <EditableField
                label={t("drawer.company")}
                value={shown.company_name}
                onSave={saveCompany}
                emptyText={t("drawer.noCompany")}
                saveOnBlur
              />
              <EditableField
                saveOnBlur
                label={t("drawer.jobTitle")}
                value={shown.job_title ?? ""}
                onSave={saveText("job_title", "jobTitle")}
                placeholder={t("drawer.jobTitlePlaceholder")}
                emptyText={t("drawer.noJobTitle")}
              />
              <EditableField
                saveOnBlur
                label={t("drawer.source")}
                value={shown.source ?? ""}
                onSave={saveText("source", "source")}
                placeholder={t("drawer.sourcePlaceholder")}
                emptyText={t("drawer.notSet")}
              />
              <EditableField
                saveOnBlur
                label={t("drawer.contactPerson")}
                value={shown.contact_person ?? ""}
                onSave={saveText("contact_person", "contactPerson")}
                placeholder={t("drawer.contactPlaceholder")}
                emptyText={t("drawer.notSet")}
              />
              <Box sx={{ gridColumn: "1 / -1" }}>
                <EditableField
                  saveOnBlur
                  label={t("drawer.postingLink")}
                  value={shown.application_url ?? ""}
                  onSave={saveUrl}
                  placeholder="https://..."
                  emptyText={t("drawer.noLink")}
                  isUrl
                />
              </Box>
              <Box sx={{ gridColumn: "1 / -1" }}>
                <EditableField
                  saveOnBlur
                  label={t("drawer.notes")}
                  value={shown.notes ?? ""}
                  onSave={saveText("notes", "notes")}
                  placeholder={t("drawer.notesPlaceholder")}
                  emptyText={t("drawer.noNotes")}
                  multiline
                  rows={4}
                />
              </Box>
            </Box>
          </DetailSection>

          <DetailSection title={t("drawer.sentWith")}>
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
                  label={t("drawer.cv")}
                  value={cvId}
                  onChange={(event) => {
                    const next = event.target.value;
                    setCvId(next);
                    save({ cv_id: next || null }, "cv").catch(() => setCvId(shown.cv_metadata_id ?? NONE));
                  }}
                  slotProps={EMPTY_CHOICE_SLOT_PROPS}
                  sx={{ maxWidth: 360 }}
                >
                  <MenuItem value={NONE}>{t("drawer.noCv")}</MenuItem>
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
                      {t("drawer.openCv")}
                    </Button>
                  </Box>
                )}
              </Box>
            </Box>
          </DetailSection>

          <DetailSection title={t("drawer.history")}>
            <History applicationId={shown.id} />
          </DetailSection>

          <Box sx={{ pt: 1, borderTop: 1, borderColor: "divider" }}>
            <Button
              ref={deleteButtonRef}
              color="error"
              startIcon={<DeleteIcon />}
              onClick={() => setConfirmDeleteId(shown.id)}
              sx={{ mt: 1.5, ml: -1 }}
            >
              {t("drawer.delete")}
            </Button>
            {confirmingDelete && (
              <Box sx={{ mt: 1 }}>
                <InlineConfirm
                  label={t("card.deleteQuestion", { company: shown.company_name })}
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
                        {t("drawer.deleteConfirm")}
                      </Button>
                      <Button size="small" color="inherit" onClick={() => setConfirmDeleteId(null)} disabled={deleting}>
                        {t("drawer.keep")}
                      </Button>
                    </>
                  }
                >
                  <Typography variant="body2">{t("card.deleteNote")}</Typography>
                </InlineConfirm>
              </Box>
            )}
          </Box>
        </LocalizationProvider>
      )}
    </DetailPanel>
  );
}
