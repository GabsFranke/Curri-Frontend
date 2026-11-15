"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { Link as LocaleLink } from "@/i18n/navigation";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import type { SxProps, Theme } from "@mui/material/styles";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { Marquee, PublicContainer, PublicSection, SectionHead } from "@/components/public";
import JobCard from "@/components/jobs/JobCard";
import { getPublicJobPath, isHttpUrl } from "@/lib/jobs/jobUtils";
import type { FeedItem } from "@/types/jobs.types";
import ArrowLink from "./ArrowLink";
import { REDUCED_MOTION } from "./motion";

/** Seconds one trip of the job marquee takes. */
const LOOP_SECONDS = 70;

export interface StripCardProps {
  item: FeedItem;
  /** The loop's second, hidden copy, whose titles are not headings. */
  copy?: boolean;
  /** Overrides the card's size (330px wide). */
  sx?: SxProps<Theme>;
}

/** One job as the board's own card without its description, with Tailor CV and Apply. */
export function StripCard({ item, copy = false, sx }: StripCardProps) {
  const t = useTranslations("marketing");
  const href = getPublicJobPath(item.job);
  const applyUrl = isHttpUrl(item.job.url) ? item.job.url : null;
  return (
    <JobCard
      job={{ ...item.job, description: "" }}
      requirements={item.requirements}
      href={href}
      // No description here, so no note that it is only the source's short one.
      hasCustomDescription
      titleComponent={copy ? "p" : "h3"}
      sx={[{ width: 330, flex: "none", height: "auto" }, ...(Array.isArray(sx) ? sx : [sx])]}
      actions={
        <>
          <Button
            component={LocaleLink}
            href={href}
            size="small"
            startIcon={<AutoAwesomeOutlinedIcon />}
            sx={(theme) => ({
              color: "primary.text",
              bgcolor: "primary.soft",
              border: `1px solid ${theme.palette.primary.line}`,
              "&:hover": { bgcolor: "primary.soft", borderColor: "primary.main" },
            })}
          >
            {t("landing.jobs.tailorCv")}
          </Button>
          {applyUrl && (
            <Button
              href={applyUrl}
              target="_blank"
              rel="noopener noreferrer"
              size="small"
              endIcon={<OpenInNewIcon />}
              sx={{ color: "text.primary" }}
            >
              {t("landing.jobs.apply")}
            </Button>
          )}
        </>
      }
    />
  );
}

export interface JobsStripProps {
  /** Open jobs on the board, for the title; null leaves the count out. */
  jobs: number | null;
  /** The board's newest jobs; with none the marquee is left out. */
  items: FeedItem[];
}

/**
 * The job board band: its size, a link to it, and a marquee of the newest
 * jobs as the board's own cards in a compact size (no description). The
 * marquee pauses on hover and focus and with its Pause button; with reduced
 * motion it scrolls by hand, shows each job once and has no button.
 */
export default function JobsStrip({ jobs, items }: JobsStripProps) {
  const t = useTranslations("marketing");
  const [paused, setPaused] = useState(false);
  const marqueeId = useId();

  return (
    <PublicSection id="jobs" alt bleed labelledBy="jobs-title">
      <PublicContainer>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
          <SectionHead
            eyebrow={t("landing.jobs.eyebrow")}
            title={jobs ? t("landing.jobs.title", { count: jobs }) : t("landing.jobs.titleNoCount")}
            titleId="jobs-title"
            text={t("landing.jobs.text")}
            sx={{ mb: 0 }}
          />
          <Box sx={{ display: "flex", alignItems: "center", gap: 2 }}>
            {items.length > 0 && (
              <Button
                size="small"
                variant="outlined"
                color="inherit"
                aria-controls={marqueeId}
                startIcon={paused ? <PlayArrowIcon /> : <PauseIcon />}
                onClick={() => setPaused((value) => !value)}
                sx={{ borderColor: "divider", [REDUCED_MOTION]: { display: "none" } }}
              >
                {paused ? t("landing.jobs.play") : t("landing.jobs.pause")}
              </Button>
            )}
            <ArrowLink href="/jobs">{t("landing.jobs.browseAll")}</ArrowLink>
          </Box>
        </Box>
      </PublicContainer>
      {items.length > 0 && (
        <Marquee id={marqueeId} label={t("landing.jobs.marqueeLabel")} testId="jobs-marquee" paused={paused} duration={LOOP_SECONDS}>
          {(copy) => items.map((item) => <StripCard key={item.postingId} item={item} copy={copy} />)}
        </Marquee>
      )}
    </PublicSection>
  );
}
