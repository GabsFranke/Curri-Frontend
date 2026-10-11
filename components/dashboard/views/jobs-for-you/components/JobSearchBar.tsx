"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  IconButton,
  InputBase,
  Tooltip,
  Typography,
} from "@mui/material";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import SearchIcon from "@mui/icons-material/Search";
import { useSnackbar } from "@/hooks/useSnackbar";
import { formatCurrency } from "@/lib/formatters";
import { countryName } from "@/lib/jobs/countries";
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
import type { SuggestQueriesResponse } from "@/types/jobs.types";
import {
  MAX_QUERIES,
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  type AddQueryResult,
} from "../hooks/useSearchDraft";
import InsufficientFundsAlert from "./InsufficientFundsAlert";
import LocationButton, { LOCATION_HINT } from "./LocationButton";
import QueryChip from "./QueryChip";

/** How often "Last searched ..." is recomputed while no `now` is passed. */
export const UPDATED_AGO_TICK_MS = 60_000;

/** Queries shown before the rest collapse into "+N more". */
export const COLLAPSED_QUERY_COUNT = 5;

/** From this many queries the chip row ends with "9 of 10". */
export const QUERY_COUNT_CAPTION_FROM = 8;

export const SUGGEST_LABEL = "Suggest searches from your profile (uses AI credits)";
export const SEARCH_RUNNING_HELP = "Added. Press Search when this search finishes to include it.";
export const FREE_MATCH_ENTER_HELP = "Added. Press Search when your list is ready; your free match scores the results.";
export const FREE_MATCH_DUPLICATE_HELP = "Already in your list. Press Search when your list is ready.";
export const FREE_MATCH_EMPTY_HELP = "Press Search to run your searches.";

/** The notes under the bar after an Enter that only added (or found nothing to add). */
const HELP_TEXT = {
  running: SEARCH_RUNNING_HELP,
  freeMatchAdded: FREE_MATCH_ENTER_HELP,
  freeMatchDuplicate: FREE_MATCH_DUPLICATE_HELP,
  freeMatchEmpty: FREE_MATCH_EMPTY_HELP,
} as const;

type HelpKind = keyof typeof HELP_TEXT;

/** The field takes a comma list of every search; each part is checked ("too-long") when it is added. */
const MAX_INPUT_LENGTH = MAX_QUERIES * (MAX_QUERY_LENGTH + 2);

/** Under the bar after a search over the limit, and on the disabled suggest button. */
const QUERY_LIMIT_MESSAGE = `You can use up to ${MAX_QUERIES} searches.`;

/** Why a typed search was not added; a duplicate is simply searched again. */
const ADD_ERRORS: Record<Exclude<AddQueryResult, "added" | "duplicate">, string> = {
  "too-short": `Use at least ${MIN_QUERY_LENGTH} characters.`,
  "too-long": `Keep it under ${MAX_QUERY_LENGTH} characters.`,
  limit: QUERY_LIMIT_MESSAGE,
  // Defensive: the bar is disabled while the draft loads.
  "not-ready": "Your searches are still loading. Try again in a moment.",
};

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
  /** Billed AI suggestions; may reject with a 402. */
  onSuggest: () => Promise<SuggestQueriesResponse>;
  suggesting?: boolean;
  /** True for queries that came from AI (`useSearchDraft().isAi`): they get the sparkle. */
  isAi?: (query: string) => boolean;
  /** The search Location (ISO country codes); a search needs at least one. */
  locations: string[];
  onLocationsChange: (locations: string[]) => void;
  /** Starts a search run of the draft (the caller saves the draft first). */
  onSearch: () => void;
  /** True while a search run is starting or active. */
  searching?: boolean;
  /**
   * The free match waits for the next search: Enter only adds what was typed
   * (the list is built before its one free run); Search adds and runs.
   */
  freeMatchPending?: boolean;
  disabled?: boolean;
  /** The draft is still loading: the Location hint and the summary wait for it. */
  loading?: boolean;
  /** Finish time of the latest completed search run ("Last searched ..."); nothing is shown without one. */
  lastSearchedAt?: string | null;
  /** End of the summary line, usually the Save search button. */
  saveAction?: React.ReactNode;
  /** Inside the input box between Location and Suggest: the auto-score toggle (`AutoScoreControl`). */
  autoScore?: React.ReactNode;
  /**
   * A failed auto-score settings save (a toggle, the switch or the limit,
   * also one sent as the options closed), under the bar like the other
   * errors while the options are closed.
   */
  autoScoreError?: string | null;
  /** Reference time for "Last searched ...", defaults to now (refreshed every `UPDATED_AGO_TICK_MS`). */
  now?: Date;
}

/** Suggestions are never free: a cost of 0 reads "no charge", never "charged $0.00". */
function describeCharge(response: SuggestQueriesResponse): string {
  const { costCents } = response.charge;
  return costCents > 0 ? `charged ${formatCurrency(costCents)}` : "no charge";
}

function describeSuggestError(error: unknown): string {
  if (getJobsErrorCode(error) === "MATCH_IN_PROGRESS") {
    // 409: one billed jobs request at a time per user; `details.runId` names an active match run.
    return typeof getJobsErrorDetails(error)?.runId === "string"
      ? "Wait for scoring to finish, then try again."
      : "Suggestions are already being generated. Try again in a moment.";
  }
  // The server answered 503: the AI model failed (the same text as the backend's).
  if (getApiErrorStatus(error) === 503 && !isNoResponse(error)) {
    return "Query suggestions are temporarily unavailable. Try again later.";
  }
  return getJobsErrorMessage(error, "Could not get suggestions. Please try again.");
}

/** "Argentina", "Argentina or Brazil", "Argentina, Brazil or Chile". */
function joinWithOr(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} or ${names[names.length - 1]}`;
}

const NOT_AI = () => false;

/**
 * The inbox search (A): one bar with the text, the Location, the auto-score
 * toggle and AI suggestions, the Search button, the searches as chips (5
 * shown, the rest behind "+N more") and a summary line with the last search
 * and the save action.
 *
 * Enter (or Search) adds what was typed, split on commas, and runs the
 * search; a search typed again is simply searched. A rejected part keeps the
 * text from it on in the field with the reason under the bar. Without a
 * Location nothing starts and the Location popover opens; while a search runs
 * (or, for Enter, while the free match waits) the parts are only added, with
 * a note under the bar. With an empty field Search runs the chips.
 */
export default function JobSearchBar({
  queries,
  onAdd,
  onRemove,
  onSuggest,
  suggesting = false,
  isAi = NOT_AI,
  locations,
  onLocationsChange,
  onSearch,
  searching = false,
  freeMatchPending = false,
  disabled = false,
  loading = false,
  lastSearchedAt,
  saveAction,
  autoScore,
  autoScoreError = null,
  now,
}: JobSearchBarProps) {
  const { showSnackbar } = useSnackbar();
  const [text, setText] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  /** The note under the bar after an Enter that did not search: a search runs, or the free match waits. */
  const [help, setHelp] = useState<HelpKind | null>(null);
  const [funds, setFunds] = useState<InsufficientFundsInfo | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [locationOpen, setLocationOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const chipRefs = useRef<Array<HTMLDivElement | null>>([]);
  /** Index of a removed chip: focus moves to the chip now there, else the previous one, else the field. */
  const removedIndexRef = useRef<number | null>(null);
  const id = useId();
  const errorId = `${id}-error`;
  const helpId = `${id}-help`;
  const searchHintId = `${id}-search-hint`;

  const [tick, setTick] = useState(() => new Date());
  useEffect(() => {
    if (now) return;
    const timer = setInterval(() => setTick(new Date()), UPDATED_AGO_TICK_MS);
    return () => clearInterval(timer);
  }, [now]);
  const lastSearched = formatUpdatedAgo(lastSearchedAt, now ?? tick);

  // Each "Added..." note lasts while its reason does: the run going on, the free match waiting.
  useEffect(() => {
    if (!searching) setHelp((current) => (current === "running" ? null : current));
  }, [searching]);
  useEffect(() => {
    if (!freeMatchPending) setHelp((current) => (current?.startsWith("freeMatch") ? null : current));
  }, [freeMatchPending]);

  useEffect(() => {
    const index = removedIndexRef.current;
    if (index === null) return;
    removedIndexRef.current = null;
    const chips = chipRefs.current.slice(0, expanded ? queries.length : Math.min(queries.length, COLLAPSED_QUERY_COUNT));
    const target = chips[index] ?? chips[index - 1] ?? inputRef.current;
    target?.focus();
  }, [queries, expanded]);

  const atLimit = queries.length >= MAX_QUERIES;
  const noLocation = locations.length === 0;
  const empty = queries.length === 0 && !text.trim();

  /** Enter or Search; with the free match waiting, Enter only adds. */
  const submit = (fromEnter: boolean) => {
    if (disabled) return;
    const parts = text.split(",").map((part) => part.trim()).filter(Boolean);
    let added = false;
    for (let index = 0; index < parts.length; index += 1) {
      const result = onAdd(parts[index]);
      if (result !== "added" && result !== "duplicate") {
        setText(parts.slice(index).join(", "));
        setAddError(ADD_ERRORS[result]);
        return;
      }
      if (result === "added") added = true;
    }
    setText("");
    setAddError(null);
    setHelp(null);
    if (noLocation) {
      setLocationOpen(true);
    } else if (searching) {
      if (parts.length > 0) setHelp("running");
    } else if (fromEnter && freeMatchPending) {
      if (added) setHelp("freeMatchAdded");
      else if (parts.length > 0) setHelp("freeMatchDuplicate");
      else if (queries.length > 0) setHelp("freeMatchEmpty");
    } else if (parts.length > 0 || queries.length > 0) {
      onSearch();
    }
  };

  const handleSuggest = async () => {
    setFunds(null);
    let response: SuggestQueriesResponse;
    try {
      response = await onSuggest();
    } catch (error) {
      // A 402 stays under the bar with its top-up action; other errors go to the snackbar.
      const insufficient = parseInsufficientFunds(error);
      if (insufficient) setFunds(insufficient);
      else showSnackbar(describeSuggestError(error), "error");
      return;
    }
    // The backend returns only the suggestions it added to the draft.
    const added = response.suggestions.length;
    const charge = describeCharge(response);
    showSnackbar(
      added > 0
        ? `Added ${added} ${added === 1 ? "suggestion" : "suggestions"} (${charge})`
        : `No new suggestions this time (${charge})`,
      added > 0 ? "success" : "info"
    );
  };

  const removeAt = (index: number, query: string) => {
    removedIndexRef.current = index;
    onRemove(query);
  };

  let searchHint: string | null = null;
  if (!disabled && !loading) {
    if (searching) searchHint = "Wait for this search to finish";
    else if (noLocation) searchHint = LOCATION_HINT;
    else if (empty) searchHint = "Type a job title or skill first";
  }

  const shown = expanded ? queries : queries.slice(0, COLLAPSED_QUERY_COUNT);
  const countries = locations.map(countryName);

  let summary: React.ReactNode = "Loading your searches...";
  if (!loading && disabled) {
    // A failed load: the Location is unknown, and the caller's error says why.
    summary = null;
  } else if (!loading && noLocation) {
    summary = (
      <Box component="span" sx={{ color: "warning.main" }}>
        Choose a location to search
      </Box>
    );
  } else if (!loading && queries.length === 0) {
    summary = "Type a job title or skill to start";
  } else if (!loading) {
    const count = `${queries.length} ${queries.length === 1 ? "search" : "searches"}`;
    summary = `${count} for jobs in or open to ${joinWithOr(countries)}`;
  }

  const describedBy = [addError && errorId, help && helpId].filter(Boolean).join(" ") || undefined;

  const searchButton = (
    <Button
      type="submit"
      variant="contained"
      disabled={disabled || searching || noLocation || empty}
      aria-describedby={searchHint ? searchHintId : undefined}
      startIcon={searching ? <CircularProgress size={18} color="inherit" /> : <SearchIcon />}
      sx={{ height: 48, px: 3, width: { xs: "100%", sm: "auto" }, whiteSpace: "nowrap" }}
    >
      {searching ? "Searching..." : "Search"}
    </Button>
  );

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Box
        component="form"
        role="search"
        aria-label="Job search"
        onSubmit={(event: React.FormEvent<HTMLFormElement>) => {
          event.preventDefault();
          submit(false);
        }}
        sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, alignItems: "stretch", gap: 1 }}
      >
        <Box
          sx={{
            flex: 1,
            minWidth: 0,
            minHeight: 48,
            display: "flex",
            alignItems: "center",
            bgcolor: "background.paper",
            border: 1,
            borderColor: addError ? "error.main" : "divider",
            borderRadius: 1,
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
          <SearchIcon aria-hidden sx={{ color: "text.secondary", ml: 1.5, mr: 1, flexShrink: 0 }} />
          <InputBase
            inputRef={inputRef}
            value={text}
            onChange={(event) => {
              setText(event.target.value);
              setAddError(null);
            }}
            onKeyDown={(event) => {
              // Handled here: a disabled Search (no Location) would block the form's implicit submission.
              // An Enter that ends an IME composition (keyCode 229 in older browsers) is not a submit.
              if (event.key !== "Enter" || event.nativeEvent.isComposing || event.keyCode === 229) return;
              event.preventDefault();
              submit(true);
            }}
            placeholder="Job title or skill, e.g. React developer"
            disabled={disabled}
            error={Boolean(addError)}
            aria-describedby={describedBy}
            inputProps={{ "aria-label": "Search jobs", "aria-invalid": Boolean(addError), maxLength: MAX_INPUT_LENGTH }}
            sx={{ flex: 1, minWidth: 0, typography: "body1" }}
          />
          <Divider orientation="vertical" flexItem sx={{ my: 1.25, mx: 0.5 }} />
          <LocationButton
            locations={locations}
            onChange={onLocationsChange}
            open={locationOpen}
            onOpenChange={setLocationOpen}
            disabled={disabled}
            loading={loading}
            compactWhenEmpty
            sx={{ alignSelf: "stretch", borderRadius: 0, px: 1.5 }}
          />
          {autoScore}
          <Tooltip title={atLimit ? QUERY_LIMIT_MESSAGE : SUGGEST_LABEL}>
            <span>
              <IconButton
                onClick={() => void handleSuggest()}
                disabled={disabled || suggesting || atLimit}
                aria-label={SUGGEST_LABEL}
                sx={{ mr: 0.5 }}
              >
                {suggesting ? <CircularProgress size={20} aria-label="Getting suggestions" /> : <AutoAwesomeIcon />}
              </IconButton>
            </span>
          </Tooltip>
        </Box>
        {/* A disabled button gets no pointer events: the tooltip sits on a wrapper (kept, so Search never remounts). */}
        <Tooltip title={searchHint ?? ""} describeChild>
          <Box component="span" sx={{ display: "flex", flexShrink: 0 }}>
            {searchButton}
          </Box>
        </Tooltip>
        {searchHint && (
          <Box component="span" id={searchHintId} sx={visuallyHiddenSx}>
            {searchHint}
          </Box>
        )}
      </Box>

      {addError && (
        <Typography id={errorId} variant="body2" color="error.main">
          {addError}
        </Typography>
      )}
      {autoScoreError && (
        <Typography role="alert" variant="body2" color="error.main">
          {autoScoreError}
        </Typography>
      )}
      {help && (
        <Typography id={helpId} variant="body2" color="text.secondary">
          {HELP_TEXT[help]}
        </Typography>
      )}
      {funds && <InsufficientFundsAlert info={funds} />}

      {queries.length > 0 && (
        <Box
          component="ul"
          aria-label="Search queries"
          sx={{ ...listResetSx, display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}
        >
          {shown.map((query, index) => (
            <Box component="li" key={query} sx={{ maxWidth: "100%" }}>
              <QueryChip
                query={query}
                fromAi={isAi(query)}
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
                label={expanded ? "Show less" : `+${queries.length - COLLAPSED_QUERY_COUNT} more`}
                variant="outlined"
                onClick={() => setExpanded((current) => !current)}
                aria-expanded={expanded}
                sx={{ borderStyle: "dashed" }}
              />
            </li>
          )}
          {queries.length >= QUERY_COUNT_CAPTION_FROM && (
            <Box component="li" sx={{ ml: 0.5 }}>
              <Typography variant="caption" color="text.secondary">
                {`${queries.length} of ${MAX_QUERIES}`}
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
        <Typography variant="body2" color="text.secondary">
          {summary}
        </Typography>
        <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5, ml: "auto" }}>
          {lastSearched && (
            <Typography variant="body2" color="text.secondary">
              {`Last searched ${lastSearched}`}
            </Typography>
          )}
          {saveAction}
        </Box>
      </Box>
    </Box>
  );
}
