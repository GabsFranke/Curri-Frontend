"use client";

import { useId, useState } from "react";
import NextLink from "next/link";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import { keyframes } from "@mui/material/styles";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import OpenInNewIcon from "@mui/icons-material/OpenInNew";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import { PublicContainer, PublicSection, SectionHead } from "@/components/public";
import JobCard from "@/components/jobs/JobCard";
import { formatCount } from "@/components/jobs/BoardStatsLine";
import { getPublicJobPath, isHttpUrl } from "@/lib/jobs/jobUtils";
import type { FeedItem } from "@/types/jobs.types";
import ArrowLink from "./ArrowLink";
import { REDUCED_MOTION } from "./motion";

/** The gap between cards, in px (the loop moves by half the track plus half a gap). */
const GAP = 16;

const scroll = keyframes`
  to { transform: translateX(calc(-50% - ${GAP / 2}px)); }
`;

/** One job; `copy` is the loop's second, hidden copy, whose titles are not headings. */
function StripCard({ item, copy }: { item: FeedItem; copy: boolean }) {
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
      sx={{ width: 330, flex: "none", height: "auto" }}
      actions={
        <>
          <Button
            component={NextLink}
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
            Tailor CV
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
              Apply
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
  const [paused, setPaused] = useState(false);
  const marqueeId = useId();

  return (
    <PublicSection id="jobs" alt bleed labelledBy="jobs-title">
      <PublicContainer>
        <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end", gap: 2, flexWrap: "wrap" }}>
          <SectionHead
            eyebrow="Job board"
            title={jobs ? `${formatCount(jobs)} open jobs.` : "Open jobs."}
            titleId="jobs-title"
            text="Browse them free, without an account. Tailor a CV to any of them from the job page."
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
                {paused ? "Play" : "Pause"}
              </Button>
            )}
            <ArrowLink href="/jobs">Browse all jobs</ArrowLink>
          </Box>
        </Box>
      </PublicContainer>
      {items.length > 0 && (
        <Box
          id={marqueeId}
          role="region"
          aria-label="Newest jobs"
          data-testid="jobs-marquee"
          data-paused={paused}
          sx={(theme) => {
            const opaque = theme.palette.common.black;
            const mask = `linear-gradient(to right, transparent, ${opaque} 6%, ${opaque} 94%, transparent)`;
            return {
              mt: 4.5,
              overflow: "hidden",
              maskImage: mask,
              WebkitMaskImage: mask,
              "&:hover .track, &:focus-within .track, &[data-paused=true] .track": { animationPlayState: "paused" },
              [REDUCED_MOTION]: { overflowX: "auto", "& .track": { animation: "none" }, "& .copy": { display: "none" } },
            };
          }}
        >
          <Box
            className="track"
            sx={{ display: "flex", gap: `${GAP}px`, width: "max-content", py: "6px", animation: `${scroll} 70s linear infinite` }}
          >
            {[false, true].map((copy) => (
              <Box
                key={String(copy)}
                className={copy ? "copy" : undefined}
                aria-hidden={copy || undefined}
                inert={copy || undefined}
                sx={{ display: "flex", gap: `${GAP}px` }}
              >
                {items.map((item) => (
                  <StripCard key={item.postingId} item={item} copy={copy} />
                ))}
              </Box>
            ))}
          </Box>
        </Box>
      )}
    </PublicSection>
  );
}
