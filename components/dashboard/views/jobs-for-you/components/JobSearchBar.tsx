"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { Box, Button, Chip, CircularProgress, Divider, IconButton, InputBase, Tooltip, Typography } from "@mui/material";
import AddIcon from "@mui/icons-material/Add";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";
import SendIcon from "@mui/icons-material/Send";
import { useSnackbar } from "@/hooks/useSnackbar";
import { formatCurrency } from "@/lib/formatters";
import { countryNameIn } from "@/lib/jobs/countries";
import {
  formatUpdatedAgo,
  getApiErrorStatus,
  getJobsErrorCode,
  getJobsErrorDetails,
  getJobsErrorMessage,
  isNoResponse,
  parseInsufficientFunds,
  type InsufficientFundsInfo,
} from "@/lib/jobs/jobUtils";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { JobsText } from "@/lib/jobs/jobsText";
import type { SuggestQueriesResponse } from "@/types/jobs.types";
import { englishJobsT, type JobsT } from "../jobsT";
import { useJobsAccess } from "../context/JobsAccessContext";
import {
  MAX_QUERIES,
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  type AddQueryResult,
} from "../hooks/useSearchDraft";
import Toast from "@/components/common/Toast";
import { InsufficientFundsToast } from "./InsufficientFundsAlert";
import LocationButton from "./LocationButton";
import { LockedIconButton } from "./LockedControls";
import QueryChip from "./QueryChip";

// English, from the message file, for the tests (`jobSearchBar.*`).
export const SUGGEST_OPEN_TOOLTIP = englishJobsT("jobSearchBar.suggestOpenTooltip");
export const DESCRIBE_PLACEHOLDER = englishJobsT("jobSearchBar.describePlaceholder");
export const CLOSE_DESCRIBE_TOOLTIP = englishJobsT("jobSearchBar.closeDescribeTooltip");
export const SUGGEST_LABEL = englishJobsT("jobSearchBar.suggestLabel");
export const SUGGEST_MORE_LABEL = englishJobsT("jobSearchBar.suggestMoreLabel");
export const SUGGEST_REQUEST_LABEL = englishJobsT("jobSearchBar.suggestRequestLabel");
export const SUGGEST_PROFILE_EMPTY = englishJobsT("jobSearchBar.suggestProfileEmpty");
export const SEARCH_RUNNING_HELP = englishJobsT("jobSearchBar.help.running");
export const DUPLICATE_HELP = englishJobsT("jobSearchBar.help.duplicate");
export const SEARCH_SHORTCUT_HELP = englishJobsT("jobSearchBar.help.shortcut");
export const SEARCH_TOOLTIP = englishJobsT("jobSearchBar.searchTooltip");
export const ADD_TOOLTIP = englishJobsT("jobSearchBar.addTooltip");

/** How often "Last searched ..." is recomputed while no `now` is passed. */
export const UPDATED_AGO_TICK_MS = 60_000;

/** Queries shown before the rest collapse into "+N more". */
export const COLLAPSED_QUERY_COUNT = 5;

/** From this many queries the chip row ends with "9 of 10". */
export const QUERY_COUNT_CAPTION_FROM = 8;

/** Longest description the server takes. */
export const MAX_DESCRIBE_LENGTH = 300;
/** How long the box takes to slide between the search field and the describe field. */
export const BAR_SLIDE_MS = 250;
/** The notes after an Add (or a search that could not run yet), in a toast: `jobSearchBar.help.<kind>`. */
type HelpKind = "running" | "duplicate" | "shortcut";

/** The field takes a comma list of every search; each part is checked ("too-long") when it is added. */
const MAX_INPUT_LENGTH = MAX_QUERIES * (MAX_QUERY_LENGTH + 2);

const visuallyHiddenSx = {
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

const listResetSx = { listStyle: "none", p: 0, m: 0 } as const;

export interface JobSearchBarProps {
  queries: string[];
  onAdd: (query: string) => AddQueryResult;
  onRemove: (query: string) => void;
  /**
   * Billed AI suggestions for what the user described (trimmed, "" for
   * nothing: from the profile alone); may reject with a 402. Not needed for
   * a visitor of the public board (Suggest is locked).
   */
  onSuggest?: (request: string) => Promise<SuggestQueriesResponse>;
  suggesting?: boolean;
  /** True for queries that came from AI (`useSearchDraft().isAi`): they get the sparkle. */
  isAi?: (query: string) => boolean;
  /** Why the AI suggested a query (`useSearchDraft().reasonOf`), shown in its chip's tooltip; null without one. */
  reasonOf?: (query: string) => string | null;
  /** The search Location (ISO country codes); a search needs at least one unless `locationRequired` is false. */
  locations: string[];
  onLocationsChange: (locations: string[]) => void;
  /**
   * A search needs a Location (default). False (the public board): Search
   * works without one, and nothing asks for one.
   */
  locationRequired?: boolean;
  /**
   * A search needs at least one word (default). False (the public board):
   * Search works with none and shows the latest jobs.
   */
  wordsRequired?: boolean;
  /** Starts a search run of the draft (the caller saves the draft first). */
  onSearch: () => void;
  /** True while a search run is starting or active. */
  searching?: boolean;
  disabled?: boolean;
  /** The draft is still loading: the Location hint and the summary wait for it. */
  loading?: boolean;
  /** Finish time of the latest completed search run ("Last searched ..."); nothing is shown without one. */
  lastSearchedAt?: string | null;
  /** End of the summary line, usually the Save search button. */
  saveAction?: React.ReactNode;
  /** Inside the input box, after Location: the auto-score toggle (`AutoScoreControl`). */
  autoScore?: React.ReactNode;
  /**
   * A failed auto-score settings save (a toggle, the switch or the limit,
   * also one sent as the options closed), said in a toast while the options
   * are closed.
   */
  autoScoreError?: string | null;
  /** The `autoScoreError` toast closed (its button or its time): the error is cleared. */
  onDismissAutoScoreError?: () => void;
  /** Reference time for "Last searched ...", defaults to now (refreshed every `UPDATED_AGO_TICK_MS`). */
  now?: Date;
}

/** Suggestions are never free: a cost of 0 reads "no charge", never "charged $0.00". */
function describeCharge(response: SuggestQueriesResponse, t: JobsT, locale: string): string {
  const { costCents } = response.charge;
  return costCents > 0 ? t("jobSearchBar.charged", { amount: formatCurrency(costCents, locale) }) : t("jobSearchBar.noCharge");
}

function describeSuggestError(error: unknown, t: JobsT, text: JobsText): string {
  if (getJobsErrorCode(error) === "PROFILE_EMPTY") return t("jobSearchBar.suggestProfileEmpty");
  if (getJobsErrorCode(error) === "MATCH_IN_PROGRESS") {
    // 409: one billed jobs request at a time per user; `details.runId` names an active match run.
    return typeof getJobsErrorDetails(error)?.runId === "string"
      ? t("jobSearchBar.suggestWaitScoring")
      : t("jobSearchBar.suggestBusy");
  }
  // The server answered 503: the AI model failed (the same text as the backend's).
  if (getApiErrorStatus(error) === 503 && !isNoResponse(error)) {
    return t("jobSearchBar.suggestUnavailable");
  }
  return getJobsErrorMessage(error, t("jobSearchBar.suggestFailed"), text);
}

/** "Argentina", "Argentina or Brazil", "Argentina, Brazil or Chile". */
function joinWithOr(names: string[], t: JobsT): string {
  if (names.length <= 1) return names.join("");
  return t("jobSearchBar.orJoin", { rest: names.slice(0, -1).join(", "), last: names[names.length - 1] });
}

const NOT_AI = () => false;
const NO_REASON = () => null;

/** Height of the input box and of the buttons beside it. */
export const BAR_HEIGHT = 40;
/** Height of the controls inside the box (Location, Suggest, auto-score): inset 4px from its border. */
export const BAR_PILL_HEIGHT = 30;

/** The icon-only controls inside the box (the sparkle, Suggest, Back): square, the box's inset height, no hover lift (the theme's). */
export const barIconButtonSx = {
  flexShrink: 0,
  width: BAR_PILL_HEIGHT,
  height: BAR_PILL_HEIGHT,
  borderRadius: 1.5,
  color: "text.secondary",
  "&:hover": { transform: "none" },
} as const;

/**
 * One of the two faces of the input box (the search field, the describe
 * field), side by side on a track that slides. The face slid away is hidden
 * once the slide ends (and shown at once when it starts), so it leaves the
 * tab order and the screen reader's view without cutting the slide short.
 */
const facePanelSx = (shown: boolean) =>
  ({
    flex: "0 0 50%",
    minWidth: 0,
    display: "flex",
    alignItems: "center",
    // The controls inside keep 4px from each other and from the border.
    gap: 0.5,
    pr: 0.5,
    visibility: shown ? "visible" : "hidden",
    transition: shown ? "visibility 0s" : `visibility 0s linear ${BAR_SLIDE_MS}ms`,
  }) as const;

/** The halves of the Add / Search control share one outline: inner corners square. */
const leftHalfSx = { borderTopRightRadius: 0, borderBottomRightRadius: 0 } as const;
const rightHalfSx = { borderTopLeftRadius: 0, borderBottomLeftRadius: 0 } as const;

/** The Add / Search halves: icons only, the box's height, and no hover lift (the theme's) that would pull a half out of the pair. */
const barButtonSx = {
  height: BAR_HEIGHT,
  width: 44,
  minWidth: 0,
  px: 0,
  "&:hover": { transform: "none", boxShadow: "none" },
  "& > svg": { fontSize: 20 },
} as const;

/**
 * The inbox search (A): the input box (the text, the Location, then the
 * AI sparkle (in the AI actions' colour) and the auto-score toggle), then
 * one control of two halves, "Add" and "Search", beside it; every button
 * but Location shows only its icon, and its tooltip says what it does; the
 * searches as chips (5 shown, the rest behind "+N more"; an AI chip's
 * reason in its tooltip) and a summary line with the last search and the
 * save action. The box takes its own row when the buttons do not fit beside
 * it (a phone, a narrow column).
 *
 * The sparkle slides the box over to its other face: "Describe what you are
 * looking for", with "Suggest searches" / "Suggest more" (paid) and a way
 * back (its button or Esc). Enter there suggests: for what was described
 * and the profile, or from the profile alone when nothing was. The text
 * stays for another round. A visitor can type; Suggest asks them to sign up.
 *
 * Add (or Enter in the field) adds what was typed, split on commas, and
 * never searches. Search (or Shift+Enter) adds it too, then runs the search
 * over every chip. A rejected part keeps the text from it on in the field
 * with the reason under the bar. Without a Location nothing starts and the
 * Location popover opens; while a search runs the parts are only added, with
 * a note in a toast. An Enter that ends an IME composition does nothing.
 * The notes, a failed auto-score save and a lack of balance for suggestions
 * are toasts; only the field's own error stays under the bar.
 */
export default function JobSearchBar({
  queries,
  onAdd,
  onRemove,
  onSuggest,
  suggesting = false,
  isAi = NOT_AI,
  reasonOf = NO_REASON,
  locations,
  onLocationsChange,
  locationRequired = true,
  wordsRequired = true,
  onSearch,
  searching = false,
  disabled = false,
  loading = false,
  lastSearchedAt,
  saveAction,
  autoScore,
  autoScoreError = null,
  onDismissAutoScoreError,
  now,
}: JobSearchBarProps) {
  const t = useTranslations("jobsForYou");
  const locale = useLocale();
  const jobsText = useJobsText();
  const { showSnackbar } = useSnackbar();
  // Under the bar after a search over the limit, and on the disabled suggest button.
  const queryLimitMessage = t("jobSearchBar.queryLimit", { max: MAX_QUERIES });
  const { guest, requestAccess } = useJobsAccess();
  const [text, setText] = useState("");
  /** The box shows its describe face (slid over from the search field). */
  const [describing, setDescribing] = useState(false);
  const [description, setDescription] = useState("");
  const describeRef = useRef<HTMLInputElement>(null);
  /** Set by a slide the user asked for: focus follows it to the face now shown. */
  const focusAfterSlideRef = useRef(false);
  const [addError, setAddError] = useState<string | null>(null);
  /** The toast after an Add, or a search that could only add: a search runs, a duplicate, ... */
  const [help, setHelp] = useState<HelpKind | null>(null);
  /** Counts the notes shown: the same note again (another duplicate) shows again with a fresh time. */
  const [helpSeq, setHelpSeq] = useState(0);
  const showHelp = (kind: HelpKind) => {
    setHelp(kind);
    setHelpSeq((current) => current + 1);
  };
  const [funds, setFunds] = useState<InsufficientFundsInfo | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef<Array<HTMLDivElement | null>>([]);
  /** Index of a removed chip: focus moves to the chip now there, else the previous one, else the field. */
  const removedIndexRef = useRef<number | null>(null);
  const id = useId();
  const errorId = `${id}-error`;
  const searchHintId = `${id}-search-hint`;
  const addHintId = `${id}-add-hint`;
  const suggestHintId = `${id}-suggest-hint`;
  const openHintId = `${id}-open-hint`;

  useEffect(() => {
    if (!focusAfterSlideRef.current) return;
    focusAfterSlideRef.current = false;
    // No scroll: the field may still be outside the box while the track slides.
    (describing ? describeRef : inputRef).current?.focus({ preventScroll: true });
  }, [describing]);

  const slideTo = (describe: boolean) => {
    focusAfterSlideRef.current = true;
    setDescribing(describe);
  };

  const [tick, setTick] = useState(() => new Date());
  useEffect(() => {
    if (now) return;
    const timer = setInterval(() => setTick(new Date()), UPDATED_AGO_TICK_MS);
    return () => clearInterval(timer);
  }, [now]);
  const lastSearched = formatUpdatedAgo(lastSearchedAt, now ?? tick, jobsText);

  // The "Added..." note lasts while its reason does: the run going on.
  useEffect(() => {
    if (!searching) setHelp((current) => (current === "running" ? null : current));
  }, [searching]);

  useEffect(() => {
    const index = removedIndexRef.current;
    if (index === null) return;
    removedIndexRef.current = null;
    const chips = chipRefs.current.slice(0, expanded ? queries.length : Math.min(queries.length, COLLAPSED_QUERY_COUNT));
    // The field of the face shown: the other one is out of reach.
    const target = chips[index] ?? chips[index - 1] ?? (describing ? describeRef : inputRef).current;
    target?.focus();
  }, [queries, expanded, describing]);

  const atLimit = queries.length >= MAX_QUERIES;
  // Only a Location the search needs is missing.
  const noLocation = locationRequired && locations.length === 0;
  const typed = text.trim().length > 0;
  // Only words the search needs are missing.
  const empty = wordsRequired && queries.length === 0 && !typed;

  /**
   * Adds what was typed, split on commas. A refused part keeps the text from
   * it on in the field with the reason under the bar (`ok` false).
   */
  /** Why a typed search was not added; a duplicate is simply kept (and searched). */
  const addErrors: Record<Exclude<AddQueryResult, "added" | "duplicate">, string> = {
    "too-short": t("jobSearchBar.tooShort", { min: MIN_QUERY_LENGTH }),
    "too-long": t("jobSearchBar.tooLong", { max: MAX_QUERY_LENGTH }),
    limit: queryLimitMessage,
    // Defensive: the bar is disabled while the draft loads.
    "not-ready": t("jobSearchBar.notReady"),
  };

  const addTyped = (): { ok: boolean; parts: string[]; added: boolean } => {
    const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
    let added = false;
    for (let index = 0; index < parts.length; index += 1) {
      const result = onAdd(parts[index]);
      if (result !== "added" && result !== "duplicate") {
        setText(parts.slice(index).join(", "));
        setAddError(addErrors[result]);
        return { ok: false, parts, added };
      }
      if (result === "added") added = true;
    }
    setText("");
    setAddError(null);
    return { ok: true, parts, added };
  };

  /** Add, or Enter in the field: adds what was typed and never searches. */
  const add = (fromEnter: boolean) => {
    if (disabled) return;
    setHelp(null);
    const { ok, parts, added } = addTyped();
    if (!ok) return;
    if (parts.length === 0) {
      // An Enter on an empty field, as if to search: say how.
      if (fromEnter && queries.length > 0) showHelp("shortcut");
    } else if (searching) {
      showHelp("running");
    } else if (!added) {
      showHelp("duplicate");
    }
  };

  /** Search, or Shift+Enter in the field: adds what was typed, then searches every chip. */
  const search = () => {
    if (disabled) return;
    setHelp(null);
    const { ok, parts } = addTyped();
    if (!ok) return;
    if (noLocation) {
      setLocationOpen(true);
    } else if (searching) {
      if (parts.length > 0) showHelp("running");
    } else if (parts.length > 0 || queries.length > 0 || !wordsRequired) {
      onSearch();
    }
  };

  const handleSuggest = async () => {
    if (!onSuggest) return;
    setFunds(null);
    let response: SuggestQueriesResponse;
    try {
      response = await onSuggest(description.trim());
    } catch (error) {
      // A 402 gets a toast with its top-up action (it stays until closed); other errors the snackbar.
      const insufficient = parseInsufficientFunds(error);
      if (insufficient) setFunds(insufficient);
      else showSnackbar(describeSuggestError(error, t, jobsText), "error");
      return;
    }
    // The backend returns only the suggestions it added to the draft.
    const added = response.suggestions.length;
    const charge = describeCharge(response, t, locale);
    showSnackbar(
      added > 0 ? t("jobSearchBar.suggestionsAdded", { count: added, charge }) : t("jobSearchBar.noNewSuggestions", { charge }),
      added > 0 ? "success" : "info"
    );
  };

  const removeAt = (index: number, query: string) => {
    removedIndexRef.current = index;
    onRemove(query);
  };

  let searchHint: string | null = null;
  let addHint: string | null = null;
  if (!disabled && !loading) {
    if (searching) searchHint = t("jobSearchBar.waitForSearch");
    else if (noLocation) searchHint = t("locationButton.hint");
    else if (empty) searchHint = t("jobSearchBar.typeFirst");
    if (atLimit) addHint = queryLimitMessage;
    else if (!typed) addHint = t("jobSearchBar.typeFirst");
  }
  const addDisabled = disabled || !typed || atLimit;
  const searchDisabled = disabled || searching || noLocation || empty;
  const suggestDisabled = disabled || suggesting || atLimit;
  const described = description.trim().length > 0;
  const suggestName = queries.length === 0 ? t("jobSearchBar.suggestName") : t("jobSearchBar.suggestMoreName");
  let suggestHint = queries.length === 0 ? t("jobSearchBar.suggestLabel") : t("jobSearchBar.suggestMoreLabel");
  if (atLimit) suggestHint = queryLimitMessage;
  else if (described) suggestHint = t("jobSearchBar.suggestRequestLabel");
  const openHint = atLimit ? queryLimitMessage : t("jobSearchBar.suggestOpenTooltip");

  /** Enter in the describe field, or its Suggest: a visitor is asked to sign up. */
  const suggestDescribed = () => {
    if (guest) requestAccess("suggest");
    else if (!suggestDisabled) void handleSuggest();
  };

  const shown = expanded ? queries : queries.slice(0, COLLAPSED_QUERY_COUNT);
  const countries = locations.map((code) => countryNameIn(code, locale));

  let summary: React.ReactNode = t("jobSearchBar.summaryLoading");
  if (!loading && disabled) {
    // A failed load: the Location is unknown, and the caller's error says why.
    summary = null;
  } else if (!loading && noLocation) {
    summary = (
      <Box component="span" sx={{ color: "warning.main" }}>
        {t("jobSearchBar.summaryChooseLocation")}
      </Box>
    );
  } else if (!loading && queries.length === 0) {
    summary = t("jobSearchBar.summaryStart");
  } else if (!loading) {
    summary =
      countries.length > 0
        ? t("jobSearchBar.summaryPlaces", { count: queries.length, places: joinWithOr(countries, t) })
        : t("jobSearchBar.summaryAnywhere", { count: queries.length });
  }

  const describedBy = addError ? errorId : undefined;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box
        component="form"
        role="search"
        aria-label={t("jobSearchBar.label")}
        // The Search half submits; the field handles Enter itself.
        onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          search();
        }}
        // The box grows first; the buttons wrap under it when they do not fit, then share that row.
        sx={{ display: "flex", flexWrap: "wrap", alignItems: "stretch", gap: 1 }}
      >
        <Box
          sx={{
            flex: "999 1 420px",
            minWidth: 0,
            minHeight: BAR_HEIGHT,
            display: "flex",
            // Clips the face slid away; "clip", not "hidden": nothing can scroll the box and shift its faces.
            overflow: "clip",
            bgcolor: "background.paper",
            border: 1,
            borderColor: addError ? "error.main" : "divider",
            borderRadius: 2,
            transition: "border-color 0.2s ease, box-shadow 0.2s ease",
            "&:hover": { borderColor: addError ? "error.main" : "primary.main" },
            // The focus ring of the app's inputs (2px), without moving the content.
            "&:focus-within": {
              borderColor: addError ? "error.main" : "primary.main",
              boxShadow: (theme) =>
                `inset 0 0 0 1px ${addError ? theme.palette.error.main : theme.palette.primary.main}`,
            },
          }}
        >
          {/* The two faces side by side: the track slides one out of the box and the other in. */}
          <Box
            sx={{
              display: "flex",
              width: "200%",
              flexShrink: 0,
              transform: describing ? "translateX(-50%)" : "none",
              transition: `transform ${BAR_SLIDE_MS}ms ease`,
              "@media (prefers-reduced-motion: reduce)": { transition: "none" },
            }}
          >
            <Box inert={describing} sx={facePanelSx(!describing)}>
              <SearchIcon aria-hidden fontSize="small" sx={{ color: "text.secondary", ml: 1.5, mr: 0.5, flexShrink: 0 }} />
              <InputBase
                inputRef={inputRef}
                value={text}
                onChange={(event) => {
                  setText(event.target.value);
                  setAddError(null);
                }}
                onKeyDown={(event) => {
                  // Enter adds, Shift+Enter searches. Handled here, never by the form: a disabled Search
                  // (no Location) would block its implicit submission, and Enter must not search.
                  // An Enter that ends an IME composition (keyCode 229 in older browsers) does nothing.
                  if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
                  event.preventDefault();
                  if (event.shiftKey) search();
                  else add(true);
                }}
                placeholder={t("jobSearchBar.placeholder")}
                disabled={disabled}
                error={Boolean(addError)}
                aria-describedby={describedBy}
                inputProps={{ "aria-label": t("jobSearchBar.searchJobs"), "aria-invalid": Boolean(addError), maxLength: MAX_INPUT_LENGTH }}
                sx={{ flex: 1, minWidth: 0, typography: "body1" }}
              />
              <Divider orientation="vertical" flexItem sx={{ my: 1.25 }} />
              <LocationButton
                locations={locations}
                onChange={onLocationsChange}
                open={locationOpen}
                onOpenChange={setLocationOpen}
                disabled={disabled}
                loading={loading}
                compactWhenEmpty
                sx={{
                  height: BAR_PILL_HEIGHT,
                  borderRadius: 1.5,
                  px: 1.25,
                  "&:hover": { transform: "none" },
                }}
              />
              {/* A disabled button gets no pointer events: each tooltip sits on a wrapper (kept, so no button remounts). */}
              <Tooltip title={openHint} describeChild>
                <Box component="span" sx={{ display: "flex", flexShrink: 0 }}>
                  <IconButton
                    type="button"
                    size="small"
                    onClick={() => slideTo(true)}
                    disabled={suggestDisabled}
                    aria-label={t("jobSearchBar.suggestOpenTooltip")}
                    aria-describedby={openHintId}
                    sx={barIconButtonSx}
                  >
                    {suggesting ? (
                      <CircularProgress size={16} color="inherit" aria-label={t("jobSearchBar.gettingSuggestions")} />
                    ) : (
                      // The colour of the app's AI actions (as Tailor CV's), while it can be pressed.
                      <AutoAwesomeIcon fontSize="inherit" sx={{ color: suggestDisabled ? undefined : "primary.main" }} />
                    )}
                  </IconButton>
                </Box>
              </Tooltip>
              {autoScore}
            </Box>
            <Box
              inert={!describing}
              // Esc anywhere on this face (the field, Suggest, Back) slides back; not one from a portal inside it.
              onKeyDown={(event: React.KeyboardEvent<HTMLDivElement>) => {
                if (event.key !== "Escape" || !event.currentTarget.contains(event.target as Node)) return;
                event.preventDefault();
                slideTo(false);
              }}
              sx={facePanelSx(describing)}
            >
              <AutoAwesomeIcon
                aria-hidden
                fontSize="small"
                sx={{ color: "primary.main", ml: 1.5, mr: 0.5, flexShrink: 0 }}
              />
              <InputBase
                inputRef={describeRef}
                value={description}
                onChange={(event) => setDescription(event.target.value)}
                onKeyDown={(event) => {
                  // Enter suggests, never adds or searches; one that ends an IME composition does nothing.
                  if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
                  event.preventDefault();
                  suggestDescribed();
                }}
                placeholder={t("jobSearchBar.describePlaceholder")}
                disabled={disabled}
                inputProps={{ "aria-label": t("jobSearchBar.describeLabel"), maxLength: MAX_DESCRIBE_LENGTH }}
                sx={{ flex: 1, minWidth: 0, typography: "body1" }}
              />
              {guest ? (
                // A visitor: Suggest opens the sign-up prompt.
                <LockedIconButton
                  feature="suggest"
                  label={suggestName}
                  icon={<SendIcon fontSize="inherit" sx={{ color: "primary.main" }} />}
                  sx={barIconButtonSx}
                />
              ) : (
                <Tooltip title={suggestHint} describeChild>
                  <Box component="span" sx={{ display: "flex", flexShrink: 0 }}>
                    <IconButton
                      type="button"
                      size="small"
                      onClick={() => {
                        // Suggest disables itself while it runs: focus waits in the field, where Enter and Esc work.
                        describeRef.current?.focus({ preventScroll: true });
                        suggestDescribed();
                      }}
                      disabled={suggestDisabled}
                      // No text on screen: the name says the action, the tooltip says the rest.
                      aria-label={suggestName}
                      aria-describedby={suggestHintId}
                      sx={barIconButtonSx}
                    >
                      {suggesting ? (
                        <CircularProgress size={16} color="inherit" aria-label="Getting suggestions" />
                      ) : (
                        <SendIcon fontSize="inherit" sx={{ color: suggestDisabled ? undefined : "primary.main" }} />
                      )}
                    </IconButton>
                  </Box>
                </Tooltip>
              )}
              <Tooltip title={t("jobSearchBar.closeDescribeTooltip")} describeChild>
                <IconButton
                  type="button"
                  size="small"
                  onClick={() => slideTo(false)}
                  aria-label={t("jobSearchBar.backToSearch")}
                  aria-keyshortcuts="Escape"
                  sx={barIconButtonSx}
                >
                  <CloseIcon fontSize="inherit" />
                </IconButton>
              </Tooltip>
            </Box>
          </Box>
        </Box>
        {/* Beside the box; on its own row at the end when the box takes the whole width (a phone). */}
        <Box sx={{ flex: "0 0 auto", ml: "auto", display: "flex", alignItems: "stretch" }}>
          {/* A disabled button gets no pointer events: each tooltip sits on a wrapper (kept, so no button remounts). */}
          {/* Icons only: the names stay for screen readers, the tooltips say what a click does. */}
          <Box role="group" aria-label={t("jobSearchBar.addOrSearch")} sx={{ display: "flex" }}>
            <Tooltip title={addHint ?? t("jobSearchBar.addTooltip")} describeChild>
              <Box component="span" sx={{ display: "flex" }}>
                <Button
                  type="button"
                  variant="outlined"
                  onClick={() => add(false)}
                  disabled={addDisabled}
                  aria-label={t("jobSearchBar.add")}
                  aria-describedby={addHint ? addHintId : undefined}
                  sx={{ ...barButtonSx, ...leftHalfSx }}
                >
                  <AddIcon />
                </Button>
              </Box>
            </Tooltip>
            <Tooltip title={searchHint ?? t("jobSearchBar.searchTooltip")} describeChild>
              <Box component="span" sx={{ display: "flex" }}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={searchDisabled}
                  aria-label={searching ? t("jobSearchBar.searching") : t("jobSearchBar.search")}
                  aria-describedby={searchHint ? searchHintId : undefined}
                  aria-keyshortcuts="Shift+Enter"
                  sx={{ ...barButtonSx, ...rightHalfSx }}
                >
                  {/* With no "Searching..." text the spinner says it: in the primary, so it shows on the disabled grey. */}
                  {searching ? <CircularProgress size={18} thickness={5} color="primary" /> : <SearchIcon />}
                </Button>
              </Box>
            </Tooltip>
          </Box>
        </Box>
        {addHint && (
          <Box component="span" id={addHintId} sx={visuallyHiddenSx}>
            {addHint}
          </Box>
        )}
        {searchHint && (
          <Box component="span" id={searchHintId} sx={visuallyHiddenSx}>
            {searchHint}
          </Box>
        )}
        {!guest && (
          <Box component="span" id={suggestHintId} sx={visuallyHiddenSx}>
            {suggestHint}
          </Box>
        )}
        <Box component="span" id={openHintId} sx={visuallyHiddenSx}>
          {openHint}
        </Box>
      </Box>

      {addError && (
        <Typography id={errorId} variant="body2" sx={{ color: "error.main" }}>
          {addError}
        </Typography>
      )}
      {autoScoreError && (
        <Toast severity="error" onClose={() => onDismissAutoScoreError?.()}>
          {autoScoreError}
        </Toast>
      )}
      {help && (
        <Toast key={helpSeq} severity="info" onClose={() => setHelp(null)}>
          {t(`jobSearchBar.help.${help}`)}
        </Toast>
      )}
      {funds && <InsufficientFundsToast info={funds} onClose={() => setFunds(null)} />}

      {queries.length > 0 && (
        <Box
          component="ul"
          aria-label={t("jobSearchBar.queries")}
          sx={{ ...listResetSx, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}
        >
          {shown.map((query, index) => (
            <Box component="li" key={query} sx={{ maxWidth: "100%" }}>
              <QueryChip
                query={query}
                fromAi={isAi(query)}
                reason={isAi(query) ? reasonOf(query) : null}
                onRemove={disabled ? undefined : () => removeAt(index, query)}
                chipRef={(element) => {
                  chipRefs.current[index] = element;
                }}
                sx={{ maxWidth: { xs: "100%", sm: 260 } }}
              />
            </Box>
          ))}
          {/* One toggle for both states, so focus stays on it. */}
          {queries.length > COLLAPSED_QUERY_COUNT && (
            <li>
              <Chip
                label={expanded ? t("jobSearchBar.showLess") : t("jobSearchBar.more", { count: queries.length - COLLAPSED_QUERY_COUNT })}
                variant="outlined"
                onClick={() => setExpanded((current) => !current)}
                aria-expanded={expanded}
                sx={{ borderStyle: "dashed" }}
              />
            </li>
          )}
          {queries.length >= QUERY_COUNT_CAPTION_FROM && (
            <Box component="li" sx={{ ml: 0.5 }}>
              <Typography variant="caption" sx={{ color: "text.secondary" }}>
                {t("jobSearchBar.queryCount", { count: queries.length, max: MAX_QUERIES })}
              </Typography>
            </Box>
          )}
        </Box>
      )}

      <Box
        sx={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          columnGap: 2,
          rowGap: 0.5,
        }}
      >
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          {summary}
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, ml: "auto" }}>
          {lastSearched && (
            <Typography variant="body2" sx={{ color: "text.secondary" }}>
              {t("jobSearchBar.lastSearched", { when: lastSearched })}
            </Typography>
          )}
          {saveAction}
        </Box>
      </Box>
    </Box>
  );
}
