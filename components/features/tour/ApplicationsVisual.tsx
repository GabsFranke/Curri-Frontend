"use client";

import { useMemo } from "react";
import { useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import type { Application } from "@/lib/api/applications";
import { ApplicationStatuses, type ApplicationStatus } from "@/components/dashboard/cv-management/types";
import { statusDotColor } from "@/components/dashboard/applications/applicationStatus";
import type { AttentionItem } from "@/components/dashboard/applications/attention/needsAttention";
import { ApplicationCardFace } from "@/components/dashboard/applications/board/ApplicationBoardCard";
import ColumnShell, { ColumnDot } from "@/components/dashboard/applications/board/ColumnShell";
import { FitWidth, tourFrameSx } from "./parts";

/** Three columns at the board's narrowest column width (176px) and its 12px gap. */
const BOARD_WIDTH = 3 * 176 + 2 * 12;

/** How many days late the flagged follow-up is. */
const LATE_DAYS = 3;

type Translator = ReturnType<typeof useTranslations<"pages">>;

interface SampleApplication {
  id: string;
  company: string;
  /** The job title's message, under `features.visuals.applications`. */
  titleKey: "lumenTitle" | "bloomTitle" | "tidewaterTitle" | "fernwoodTitle";
  status: ApplicationStatus;
  /** Days before today it was sent. */
  appliedDaysAgo: number;
  /** Days before today its follow-up was due: it is flagged as late. */
  followUpDaysAgo?: number;
}

/** In the order the board shows them: each column's newest first. */
const COLUMNS: Array<{ status: ApplicationStatus; titleKey: "applied" | "interviewing" | "offer"; applications: SampleApplication[] }> = [
  {
    status: ApplicationStatuses.APPLIED,
    titleKey: "applied",
    applications: [
      { id: "lumen", company: "Lumen Analytics", titleKey: "lumenTitle", status: ApplicationStatuses.APPLIED, appliedDaysAgo: 2 },
      {
        id: "bloom",
        company: "Bloom Health Tech",
        titleKey: "bloomTitle",
        status: ApplicationStatuses.APPLIED,
        appliedDaysAgo: 9,
        followUpDaysAgo: LATE_DAYS,
      },
    ],
  },
  {
    status: ApplicationStatuses.INTERVIEWING,
    titleKey: "interviewing",
    applications: [
      { id: "tidewater", company: "Tidewater Software", titleKey: "tidewaterTitle", status: ApplicationStatuses.INTERVIEWING, appliedDaysAgo: 14 },
    ],
  },
  {
    status: ApplicationStatuses.OFFER,
    titleKey: "offer",
    applications: [
      { id: "fernwood", company: "Fernwood Labs", titleKey: "fernwoodTitle", status: ApplicationStatuses.OFFER, appliedDaysAgo: 27 },
    ],
  },
];

/** The calendar day `daysAgo` before `today` as the application form sends it ("yyyy-MM-dd"), counted in UTC so every time zone gets the same string. */
const dayValue = (today: string, daysAgo: number) =>
  new Date(Date.parse(`${today.slice(0, 10)}T00:00:00Z`) - daysAgo * 86_400_000).toISOString().slice(0, 10);

function toApplication(sample: SampleApplication, today: string, t: Translator): Application {
  const title = t(`features.visuals.applications.${sample.titleKey}`);
  return {
    id: sample.id,
    auth0_user_id: "",
    cv_metadata_id: null,
    posting_id: null,
    company_name: sample.company,
    job_title: title,
    application_date: dayValue(today, sample.appliedDaysAgo),
    status: sample.status,
    stage: sample.status === ApplicationStatuses.APPLIED ? "APPLIED" : sample.status === ApplicationStatuses.INTERVIEWING ? "INTERVIEWING" : "OFFER",
    notes: null,
    application_url: null,
    contact_person: null,
    follow_up_date: sample.followUpDaysAgo === undefined ? null : dayValue(today, sample.followUpDaysAgo),
    priority: null,
    source: null,
    created_at: today,
    updated_at: today,
    cv: { id: `cv-${sample.id}`, cv_name: t("features.visuals.applications.cvName", { title, company: sample.company }) },
  };
}

export interface ApplicationsVisualProps {
  /** The day the sample is counted from, an ISO date or moment. The server page passes it so the server and the browser draw the same days. */
  today: string;
}

/**
 * The applications board as the Applications page draws it: its columns
 * (`ColumnShell`) and cards (`ApplicationCardFace`) on sample data, one card
 * flagged with a late follow-up. A picture: it is hidden from assistive tech
 * and inert, so no card can be focused, dragged or opened, and its column
 * titles are not headings, so the page's outline holds only the band titles.
 * Drawn at the board's width and scaled down on phones.
 */
export default function ApplicationsVisual({ today }: ApplicationsVisualProps) {
  const t = useTranslations("pages");
  // Days are counted from the day given, never from the clock, so the sample never reads as old.
  const columns = useMemo(
    () =>
      COLUMNS.map((column) => ({
        ...column,
        applications: column.applications.map((sample) => {
          const application = toApplication(sample, today, t);
          const flag: AttentionItem | null =
            sample.followUpDaysAgo === undefined ? null : { application, reason: "follow-up-late", days: sample.followUpDaysAgo };
          return { application, flag };
        }),
      })),
    [today, t]
  );

  return (
    <Box
      role="img"
      aria-label={t("features.visuals.applications.label")}
      sx={tourFrameSx}
    >
      <FitWidth width={BOARD_WIDTH}>
        <Box inert sx={{ display: "flex", gap: 1.5 }}>
          {columns.map((column) => (
            <ColumnShell
              key={column.status}
              id={column.status}
              title={t(`features.visuals.applications.${column.titleKey}`)}
              marker={<ColumnDot color={statusDotColor(column.status)} />}
              count={column.applications.length}
              titleComponent="p"
            >
              {column.applications.map(({ application, flag }) => (
                <li key={application.id}>
                  <ApplicationCardFace application={application} flag={flag} />
                </li>
              ))}
            </ColumnShell>
          ))}
        </Box>
      </FitWidth>
    </Box>
  );
}
