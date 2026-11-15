"use client";

import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "@/i18n/navigation";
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
import type { JobsText } from "@/lib/jobs/jobsText";
import { useJobsText } from "@/lib/jobs/useJobsText";
import type { JobsT } from "@/components/dashboard/views/jobs-for-you/jobsT";
import { scoreCostText } from "./ScoredJob";

/** Longest title or company the endpoint takes. */
const FIELD_MAX_LENGTH = 300;
/** Longest link the endpoint takes. */
const URL_MAX_LENGTH = 2048;
/** The cap of `MANUAL_POSTINGS_LIMIT` when the error does not say it. */
const DEFAULT_MAX_POSTINGS = 500;
/** The translator of the `cv.pasteStep` messages. */
type PasteT = ReturnType<typeof useTranslations<"cv.pasteStep">>;

/** The length rule under the description. */
const descriptionRule = (t: PasteT) => t("descriptionRule", { min: CUSTOM_DESCRIPTION_MIN_LENGTH, max: CUSTOM_DESCRIPTION_MAX_LENGTH });

/** Why the pasted description cannot be scored, or null when it can. Counts what the backend counts. */
export function descriptionError(text: string, t: PasteT): string | null {
  const length = pastedDescriptionLength(text);
  if (length === 0) return t("pasteDescription");
  if (length < CUSTOM_DESCRIPTION_MIN_LENGTH) {
    return t("tooShort", { min: CUSTOM_DESCRIPTION_MIN_LENGTH, length });
  }
  if (length > CUSTOM_DESCRIPTION_MAX_LENGTH) {
    return t("tooLong", { length, max: CUSTOM_DESCRIPTION_MAX_LENGTH });
  }
  return null;
}

/**
 * The page's text for a failed `POST postings/manual`: the pasted jobs cap,
 * an invalid posting, then everything a card's Score says (not enough
 * balance, an empty profile, a full queue, too many requests).
 */
export function toPasteScoreError(err: unknown, t: PasteT, tJobsForYou: JobsT, jobs: JobsText): CardScoreError {
  if (getJobsErrorCode(err) === "MANUAL_POSTINGS_LIMIT") {
    const max = getJobsErrorDetails(err)?.maxPostings;
    return {
      message: t("pastedLimit", { max: typeof max === "number" ? max : DEFAULT_MAX_POSTINGS }),
      addBalance: false,
    };
  }
  if (getApiErrorStatus(err) === 400) {
    return {
      message: t("checkPosting", { rule: descriptionRule(t), max: FIELD_MAX_LENGTH }),
      addBalance: false,
    };
  }
  return toCardScoreError(err, tJobsForYou, jobs);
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
  const t = useTranslations("cv.pasteStep");
  const tJobsForYou = useTranslations("jobsForYou");
  const jobs = useJobsText();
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
  const fieldError = submitted || tooLong ? descriptionError(description, t) : null;
  const urlInvalid = url.trim() !== "" && !isHttpUrl(url.trim());
  const urlError = submitted && urlInvalid ? t("invalidUrl") : null;

  const handleSubmit = async (action: PasteAction) => {
    if (requesting) return;
    setSubmitted(true);
    if (descriptionError(description, t)) {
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
      setError(toPasteScoreError(err, t, tJobsForYou, jobs));
      setRequesting(null);
    }
  };

  return (
    <Box component="section" aria-label={t("sectionLabel")} sx={{ display: "flex", flexDirection: "column", gap: 2 }}>
      <TextField
        fullWidth
        multiline
        required
        minRows={8}
        maxRows={20}
        label={t("descriptionLabel")}
        placeholder={t("descriptionPlaceholder")}
        inputRef={descriptionRef}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        disabled={requesting !== null}
        error={Boolean(fieldError)}
        helperText={
          <Box component="span" sx={{ display: "flex", justifyContent: "space-between", gap: 2 }}>
            {/* Not live: it changes with every key. A press of either button focuses the field, which reads it. */}
            <span>{fieldError ?? descriptionRule(t)}</span>
            <Box component="span" sx={{ flexShrink: 0 }}>
              {t("counter", { count: length, max: CUSTOM_DESCRIPTION_MAX_LENGTH })}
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
          label={t("titleLabel")}
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          disabled={requesting !== null}
          slotProps={{ htmlInput: { maxLength: FIELD_MAX_LENGTH } }}
        />
        <TextField
          label={t("companyLabel")}
          value={company}
          onChange={(event) => setCompany(event.target.value)}
          disabled={requesting !== null}
          slotProps={{ htmlInput: { maxLength: FIELD_MAX_LENGTH } }}
        />
        <TextField
          label={t("linkLabel")}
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
          {t("tailor")}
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
          {t("score")}
        </Button>
        {status && (
          <Typography variant="caption" sx={{ color: "text.secondary" }}>
            {scoreCostText(status.freeScoresLeft ?? 0, tJobsForYou)}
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
