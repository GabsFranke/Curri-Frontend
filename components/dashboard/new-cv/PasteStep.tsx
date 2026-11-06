"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Box, Button, CircularProgress, TextField, Typography } from "@mui/material";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import InsightsIcon from "@mui/icons-material/Insights";
import { newCvPath } from "@/components/dashboard/cv-management/cvRoutes";
import { CardScoreErrorLine } from "@/components/dashboard/views/jobs-for-you/components/CardScoreButton";
import { useSearchStatus } from "@/components/dashboard/views/jobs-for-you/hooks/useSearchStatus";
import {
  toCardScoreError,
  type CardScoreError,
} from "@/components/dashboard/views/jobs-for-you/hooks/useCardScoring";
import { scoreManualPosting } from "@/lib/api/jobs";
import {
  CUSTOM_DESCRIPTION_MAX_LENGTH,
  CUSTOM_DESCRIPTION_MIN_LENGTH,
  getApiErrorStatus,
  getJobsErrorCode,
  getJobsErrorDetails,
  isHttpUrl,
  pastedDescriptionLength,
} from "@/lib/jobs/jobUtils";
import type { ScoreManualPostingRequest } from "@/types/jobs.types";
import { scoreCostText } from "./ScoredJob";

/** Longest title or company the endpoint takes. */
const FIELD_MAX_LENGTH = 300;
/** Longest link the endpoint takes. */
const URL_MAX_LENGTH = 2048;
/** The cap of `MANUAL_POSTINGS_LIMIT` when the error does not say it. */
const DEFAULT_MAX_POSTINGS = 500;
/** A link the backend would drop: it keeps only http(s) links. */
const URL_ERROR = "Please enter a valid URL (e.g., https://example.com).";

const formatCount = (count: number) => count.toLocaleString("en-US");

/** The length rule under the description. */
export const DESCRIPTION_RULE = `${formatCount(CUSTOM_DESCRIPTION_MIN_LENGTH)} to ${formatCount(
  CUSTOM_DESCRIPTION_MAX_LENGTH
)} characters`;

/** Why the pasted description cannot be scored, or null when it can. Counts what the backend counts. */
export function descriptionError(text: string): string | null {
  const length = pastedDescriptionLength(text);
  if (length === 0) return "Paste the job description.";
  if (length < CUSTOM_DESCRIPTION_MIN_LENGTH) {
    return `Paste at least ${CUSTOM_DESCRIPTION_MIN_LENGTH} characters (${length} so far).`;
  }
  if (length > CUSTOM_DESCRIPTION_MAX_LENGTH) {
    return `Too long: ${formatCount(length)} characters. Shorten it to ${formatCount(CUSTOM_DESCRIPTION_MAX_LENGTH)}.`;
  }
  return null;
}

/**
 * The page's text for a failed `POST postings/manual`: the pasted jobs cap,
 * an invalid posting, then everything a card's Score says (not enough
 * balance, an empty profile, a full queue, too many requests).
 */
export function toPasteScoreError(err: unknown): CardScoreError {
  if (getJobsErrorCode(err) === "MANUAL_POSTINGS_LIMIT") {
    const max = getJobsErrorDetails(err)?.maxPostings;
    return {
      message: `You can keep at most ${typeof max === "number" ? max : DEFAULT_MAX_POSTINGS} pasted jobs. Unsave one to paste another.`,
      addBalance: false,
    };
  }
  if (getApiErrorStatus(err) === 400) {
    return {
      message: `Check the posting: the description must be ${DESCRIPTION_RULE}, the title and company at most ${FIELD_MAX_LENGTH} characters each.`,
      addBalance: false,
    };
  }
  return toCardScoreError(err);
}

/** The button whose request is on its way. */
type PasteAction = "tailor" | "score";

/**
 * The Paste step of the New CV page: the posting's description (required,
 * with its length rule and a counter), title, company and link, inline.
 * Both buttons store it as a job only this user sees (`POST
 * postings/manual`). Tailor CV, the main button, asks for no score
 * (`score: false`), so no run is queued and the page continues with the
 * unscored job (`?postingId=`), which has its own Score and the Tailor step.
 * Score job scores it like a job card's Score, then the page continues with
 * that job and the run that scores it (`?postingId=&runId=`). A press of
 * either that finds the description or link wrong moves focus to that field
 * (its error is read with it); a refused request shows under the buttons and
 * takes focus. While one request runs, both buttons stay focusable but do
 * nothing.
 */
export default function PasteStep({ templateId = null }: { templateId?: string | null }) {
  const router = useRouter();
  const { status } = useSearchStatus();
  const [title, setTitle] = useState("");
  const [company, setCompany] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [requesting, setRequesting] = useState<PasteAction | null>(null);
  const [error, setError] = useState<CardScoreError | null>(null);
  const descriptionRef = useRef<HTMLTextAreaElement>(null);
  const urlRef = useRef<HTMLInputElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const mountedRef = useRef(false);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (error) errorRef.current?.focus();
  }, [error]);

  const length = pastedDescriptionLength(description);
  const tooLong = length > CUSTOM_DESCRIPTION_MAX_LENGTH;
  // The rule shows until a press finds the text wrong; a text over the limit says so at once.
  const fieldError = submitted || tooLong ? descriptionError(description) : null;
  const urlInvalid = url.trim() !== "" && !isHttpUrl(url.trim());
  const urlError = submitted && urlInvalid ? URL_ERROR : null;

  const handleSubmit = async (action: PasteAction) => {
    if (requesting) return;
    setSubmitted(true);
    if (descriptionError(description)) {
      descriptionRef.current?.focus();
      return;
    }
    if (urlInvalid) {
      urlRef.current?.focus();
      return;
    }
    const body: ScoreManualPostingRequest = { description };
    if (title.trim()) body.title = title.trim();
    if (company.trim()) body.company = company.trim();
    if (url.trim()) body.url = url.trim();
    if (action === "tailor") body.score = false;
    setRequesting(action);
    setError(null);
    try {
      const response = await scoreManualPosting(body);
      // Left while the request was on its way: stay where the user went.
      if (!mountedRef.current) return;
      // The page continues with the stored job and follows its run, if any; this step goes away.
      router.replace(newCvPath(response.postingId, response.run?.id, templateId));
    } catch (err) {
      setError(toPasteScoreError(err));
      setRequesting(null);
    }
  };

  return (
    <Box component="section" aria-label="Job posting" sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <TextField
        fullWidth
        multiline
        required
        minRows={8}
        maxRows={20}
        label="Job description"
        placeholder="Paste the job posting here"
        inputRef={descriptionRef}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        disabled={requesting !== null}
        error={Boolean(fieldError)}
        helperText={
          <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
            {/* Not live: it changes with every key. A press of either button focuses the field, which reads it. */}
            <span>{fieldError ?? DESCRIPTION_RULE}</span>
            <Box component="span" sx={{ flexShrink: 0 }}>
              {`${formatCount(length)} / ${formatCount(CUSTOM_DESCRIPTION_MAX_LENGTH)}`}
            </Box>
          </Box>
        }
      />

      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "minmax(0, 1fr)", sm: "repeat(3, minmax(0, 1fr))" },
          gap: 1.5,
        }}
      >
        <TextField
          label="Job title"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          disabled={requesting !== null}
          slotProps={{ htmlInput: { maxLength: FIELD_MAX_LENGTH } }}
        />
        <TextField
          label="Company"
          value={company}
          onChange={(event) => setCompany(event.target.value)}
          disabled={requesting !== null}
          slotProps={{ htmlInput: { maxLength: FIELD_MAX_LENGTH } }}
        />
        <TextField
          label="Link (optional)"
          type="url"
          placeholder="https://"
          inputRef={urlRef}
          value={url}
          onChange={(event) => setUrl(event.target.value)}
          disabled={requesting !== null}
          error={Boolean(urlError)}
          helperText={urlError}
          slotProps={{ htmlInput: { maxLength: URL_MAX_LENGTH }, inputLabel: { shrink: true } }}
        />
      </Box>

      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 1.5 }}>
        <Button
          variant="contained"
          onClick={() => void handleSubmit("tailor")}
          // Not disabled, so focus stays on it while the request is on its way.
          aria-disabled={requesting !== null || undefined}
          startIcon={
            requesting === "tailor" ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <AutoAwesomeOutlinedIcon fontSize="small" />
            )
          }
        >
          Tailor CV
        </Button>
        <Button
          variant="outlined"
          onClick={() => void handleSubmit("score")}
          aria-disabled={requesting !== null || undefined}
          startIcon={
            requesting === "score" ? (
              <CircularProgress size={18} color="inherit" />
            ) : (
              <InsightsIcon fontSize="small" />
            )
          }
        >
          Score job
        </Button>
        {status && (
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {scoreCostText(status.freeScoresLeft ?? 0)}
          </Typography>
        )}
      </Box>

      {error && (
        <Box ref={errorRef} tabIndex={-1} sx={{ "&:focus": { outline: "none" } }}>
          <CardScoreErrorLine error={error} />
        </Box>
      )}
    </Box>
  );
}
