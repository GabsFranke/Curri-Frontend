"use client";

import React, { useId, useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  TextField,
  Tooltip,
  Typography,
} from "@mui/material";
import type { SxProps, Theme } from "@mui/material/styles";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import CancelIcon from "@mui/icons-material/Cancel";
import SearchIcon from "@mui/icons-material/Search";
import { formatCurrency } from "@/lib/formatters";
import {
  getJobsErrorCode,
  getJobsErrorDetails,
  getJobsErrorMessage,
  parseInsufficientFunds,
} from "@/lib/jobs/jobUtils";
import type { SuggestQueriesResponse } from "@/types/jobs.types";
import {
  MAX_QUERIES,
  MAX_QUERY_LENGTH,
  MIN_QUERY_LENGTH,
  type AddQueryResult,
} from "../hooks/useSearchDraft";
import InsufficientFundsAlert from "./InsufficientFundsAlert";
import LocationField from "./LocationField";

const ADD_ERRORS: Record<Exclude<AddQueryResult, "added">, string> = {
  "too-short": `Use at least ${MIN_QUERY_LENGTH} characters.`,
  "too-long": `Keep it under ${MAX_QUERY_LENGTH} characters.`,
  duplicate: "That search is already in the list.",
  limit: `You can use up to ${MAX_QUERIES} searches.`,
  "not-ready": "Your searches are still loading. Try again in a moment.",
};

type SuggestOutcome =
  | { kind: "success"; added: number; response: SuggestQueriesResponse }
  | { kind: "error"; error: unknown };

export interface QueryEditorProps {
  queries: string[];
  onAdd: (query: string) => AddQueryResult;
  onRemove: (query: string) => void;
  /** Billed "Suggest more"; may reject with a 402. */
  onSuggest: () => Promise<SuggestQueriesResponse>;
  suggesting?: boolean;
  /** True for queries that came from AI (`useSearchDraft().isAi`): they get the sparkle. */
  isAi?: (query: string) => boolean;
  /** The search Location (ISO country codes); Search needs at least one. */
  locations: string[];
  onLocationsChange: (locations: string[]) => void;
  /** Runs the search with the current queries and Location. */
  onSearch: () => void;
  searchLabel?: string;
  /** True while a search run is active: Search shows progress and is disabled. */
  searching?: boolean;
  disabled?: boolean;
  /** The draft is still loading: the Location hint waits for it. */
  loading?: boolean;
  /** Right side of the "Your searches" header, e.g. Save search and the Saved searches menu (D4). */
  headerActions?: React.ReactNode;
  sx?: SxProps<Theme>;
}

function describeCharge(response: SuggestQueriesResponse): string {
  return response.charge.free ? "free" : `charged ${formatCurrency(response.charge.costCents)}`;
}

const NOT_AI = () => false;

/**
 * Editable list of search queries with add, remove and billed AI
 * suggestions, and the search Location under them. Search is disabled
 * without a query or without a Location.
 */
export default function QueryEditor({
  queries,
  onAdd,
  onRemove,
  onSuggest,
  suggesting = false,
  isAi = NOT_AI,
  locations,
  onLocationsChange,
  onSearch,
  searchLabel = "Search",
  searching = false,
  disabled = false,
  loading = false,
  headerActions,
  sx,
}: QueryEditorProps) {
  const [draft, setDraft] = useState("");
  const [addError, setAddError] = useState<string | null>(null);
  const [outcome, setOutcome] = useState<SuggestOutcome | null>(null);
  const billingNoteId = useId();
  const locationHintId = useId();

  const atLimit = queries.length >= MAX_QUERIES;
  const noLocation = locations.length === 0;
  const showLocationHint = noLocation && !loading;

  const handleAdd = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!draft.trim()) return;
    const result = onAdd(draft);
    if (result === "added") {
      setDraft("");
      setAddError(null);
    } else {
      setAddError(ADD_ERRORS[result]);
    }
  };

  const handleSuggest = async () => {
    setOutcome(null);
    try {
      const response = await onSuggest();
      // The backend returns only the suggestions it added to the draft.
      setOutcome({ kind: "success", added: response.suggestions.length, response });
    } catch (error) {
      setOutcome({ kind: "error", error });
    }
  };

  const describeSuggestError = (error: unknown): string => {
    if (getJobsErrorCode(error) !== "MATCH_IN_PROGRESS") {
      return getJobsErrorMessage(error, "Could not get suggestions. Please try again.");
    }
    // 409: one billed jobs request at a time per user; `details.runId` names an active match run.
    return typeof getJobsErrorDetails(error)?.runId === "string"
      ? "Wait for scoring to finish, then try again."
      : "Suggestions are already being generated. Try again in a moment.";
  };

  const funds = outcome?.kind === "error" ? parseInsufficientFunds(outcome.error) : null;
  const suggestError = outcome?.kind === "error" ? describeSuggestError(outcome.error) : null;

  return (
    <Box sx={[{ display: "flex", flexDirection: "column", gap: 1.5 }, ...(Array.isArray(sx) ? sx : [sx])]}>
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1 }}>
        <Box sx={{ display: "flex", alignItems: "baseline", gap: 1 }}>
          <Typography variant="subtitle2" component="h2">
            Your searches
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {`${queries.length}/${MAX_QUERIES}`}
          </Typography>
        </Box>
        {headerActions && (
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1 }}>{headerActions}</Box>
        )}
      </Box>

      {queries.length === 0 ? (
        <Typography variant="body2" color="text.secondary">
          Add a job title, skill or role to search for.
        </Typography>
      ) : (
        <Box
          component="ul"
          aria-label="Search queries"
          sx={{ listStyle: "none", p: 0, m: 0, display: "flex", flexWrap: "wrap", gap: 0.75 }}
        >
          {queries.map((query) => {
            const fromAi = isAi(query);
            return (
              <li key={query}>
                <Chip
                  label={query}
                  variant={fromAi ? "filled" : "outlined"}
                  color={fromAi ? "secondary" : "default"}
                  icon={fromAi ? <AutoAwesomeIcon titleAccess="AI suggestion" /> : undefined}
                  onDelete={disabled ? undefined : () => onRemove(query)}
                  deleteIcon={<CancelIcon titleAccess={`Remove ${query}`} />}
                  sx={{ maxWidth: "100%" }}
                />
              </li>
            );
          })}
        </Box>
      )}

      <Box
        component="form"
        onSubmit={handleAdd}
        sx={{ display: "flex", flexDirection: { xs: "column", sm: "row" }, gap: 1 }}
      >
        <TextField
          size="small"
          fullWidth
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            setAddError(null);
          }}
          placeholder="Add a search, e.g. React developer"
          disabled={disabled || atLimit}
          error={Boolean(addError)}
          helperText={addError ?? undefined}
          slotProps={{ htmlInput: { "aria-label": "New search", maxLength: MAX_QUERY_LENGTH } }}
        />
        <Box sx={{ display: "flex", gap: 1, flexShrink: 0, alignItems: "flex-start" }}>
          <Button type="submit" variant="outlined" disabled={disabled || atLimit || !draft.trim()}>
            Add
          </Button>
          <Box sx={{ display: "flex", flexDirection: "column", alignItems: "center" }}>
            <Tooltip title="AI suggestions, billed per use">
              <span>
                <Button
                  variant="outlined"
                  onClick={handleSuggest}
                  disabled={disabled || suggesting || atLimit}
                  startIcon={suggesting ? <CircularProgress size={16} /> : <AutoAwesomeIcon />}
                  aria-describedby={billingNoteId}
                >
                  Suggest more
                </Button>
              </span>
            </Tooltip>
            <Typography id={billingNoteId} variant="caption" color="text.secondary">
              Uses AI credits
            </Typography>
          </Box>
        </Box>
      </Box>

      {outcome?.kind === "success" && (
        <Alert severity={outcome.added > 0 ? "success" : "info"} onClose={() => setOutcome(null)}>
          {outcome.added > 0
            ? `Added ${outcome.added} ${outcome.added === 1 ? "suggestion" : "suggestions"} (${describeCharge(outcome.response)}).`
            : `No new suggestions this time (${describeCharge(outcome.response)}).`}
        </Alert>
      )}
      {funds && <InsufficientFundsAlert info={funds} />}
      {suggestError && !funds && (
        <Alert severity="error" onClose={() => setOutcome(null)}>
          {suggestError}
        </Alert>
      )}

      <LocationField
        locations={locations}
        onChange={onLocationsChange}
        disabled={disabled}
        loading={loading}
        hintId={locationHintId}
        sx={{ mt: 1 }}
        action={
          <Button
            variant="contained"
            onClick={onSearch}
            disabled={disabled || searching || queries.length === 0 || noLocation}
            aria-describedby={showLocationHint ? locationHintId : undefined}
            startIcon={searching ? <CircularProgress size={16} color="inherit" /> : <SearchIcon />}
            sx={{ flex: { xs: 1, sm: "none" } }}
          >
            {searching ? "Searching..." : searchLabel}
          </Button>
        }
      />
    </Box>
  );
}
