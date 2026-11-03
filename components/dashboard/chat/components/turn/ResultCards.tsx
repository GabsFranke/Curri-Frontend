"use client";

import React, { useState } from "react";
import Link from "next/link";
import useSWR from "swr";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import Collapse from "@mui/material/Collapse";
import IconButton from "@mui/material/IconButton";
import Typography from "@mui/material/Typography";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import PersonOutlineIcon from "@mui/icons-material/PersonOutline";
import ViewQuiltOutlinedIcon from "@mui/icons-material/ViewQuiltOutlined";
import type { CvMetadata } from "@/components/dashboard/cv-view/types/cv.types";
import { CV_LIST_KEY } from "@/hooks/useCvList";
import { fetcherCvs } from "@/lib/swrFetchers";
import { Appear, Chevron } from "./parts";
import type { ResultCard } from "./turnModel";

const ACTIONS: Record<ResultCard["kind"], string> = { template: "Open in editor", cv: "Open CV", profile: "Review" };

const SHOWN_CHANGES = 4;

/** A CV's name from the CV list cache (the list loads when the cache has none). */
function useCardTitle(card: ResultCard): string {
  const { data: cvs } = useSWR<CvMetadata[]>(card.kind === "cv" ? CV_LIST_KEY : null, fetcherCvs);
  if (card.kind !== "cv") return card.title;
  return cvs?.find((cv) => cv.id === card.id)?.cv_name || card.title;
}

function ResultCardView({ card }: { card: ResultCard }) {
  const [open, setOpen] = useState(false);
  const title = useCardTitle(card);
  const id = `card-${card.key}`;
  const shown = card.changes.slice(0, SHOWN_CHANGES);
  const more = card.changes.length - shown.length;
  const Icon = card.kind === "cv" ? DescriptionOutlinedIcon : card.kind === "profile" ? PersonOutlineIcon : ViewQuiltOutlinedIcon;
  return (
    <Box data-testid="result-card" sx={(theme) => ({ border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius.lg}px`, bgcolor: "background.paper", p: 1.25 })}>
      <Box sx={{ display: "flex", gap: 1.25, alignItems: "flex-start" }}>
        {card.kind === "template" && card.image ? (
          <Box sx={(theme) => ({ flex: "none", width: 52, aspectRatio: "1 / 1.414", overflow: "hidden", border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius.sm}px`, bgcolor: "background.default" })}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={card.image} alt="" style={{ width: "100%", height: "100%", objectFit: "cover", objectPosition: "top", display: "block" }} />
          </Box>
        ) : (
          <Box sx={(theme) => ({ flex: "none", width: 40, height: 40, display: "grid", placeItems: "center", borderRadius: `${theme.tokens.radius.md}px`, bgcolor: "primary.soft", border: 1, borderColor: "primary.line", color: "primary.text" })}>
            <Icon fontSize="small" />
          </Box>
        )}
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant="body2" noWrap sx={{ fontWeight: 600 }}>
            {title}
          </Typography>
          <Typography variant="caption" component="div" sx={{ color: "text.secondary", fontWeight: 400 }}>
            {`${card.changes.length} ${card.changes.length === 1 ? "change" : "changes"}`}
          </Typography>
          <Button
            component={Link}
            href={card.href}
            size="small"
            sx={{ mt: 0.5, ml: -0.75, minWidth: 0, px: 0.75, color: "primary.text", typography: "caption", fontWeight: 600 }}
          >
            {ACTIONS[card.kind]}
          </Button>
        </Box>
        {card.changes.length > 0 && (
          <IconButton size="small" aria-label={open ? "Hide changes" : "Show changes"} aria-expanded={open} aria-controls={open ? id : undefined} onClick={() => setOpen(!open)} sx={{ color: "text.secondary", width: 28, height: 28 }}>
            <Chevron open={open} />
          </IconButton>
        )}
      </Box>
      <Collapse in={open} unmountOnExit>
        <Box id={id} component="ul" sx={{ m: 0, mt: 1, pt: 1, pl: 2, borderTop: 1, borderColor: "divider", display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 0.25, color: "text.secondary" }}>
          {shown.map((change, i) => (
            <Typography key={`${change}-${i}`} component="li" variant="caption" sx={{ fontWeight: 400 }}>
              {change}
            </Typography>
          ))}
          {more > 0 && (
            <Typography component="li" variant="caption" sx={{ fontWeight: 400, listStyle: "none", ml: -2 }}>
              {`and ${more} more`}
            </Typography>
          )}
        </Box>
      </Collapse>
    </Box>
  );
}

/** One card per thing the turn changed, each with its link and its list of changes. */
export default function ResultCards({ results }: { results: ResultCard[] }) {
  if (results.length === 0) return null;
  return (
    <Box sx={{ display: "grid", gridTemplateColumns: "minmax(0, 1fr)", gap: 1 }}>
      {results.map((card) => (
        <Appear key={card.key} id={`card-${card.key}`}>
          <ResultCardView card={card} />
        </Appear>
      ))}
    </Box>
  );
}
