/**
 * ProfileView
 *
 * The profile as one document (`DocumentLayout`), read and edited in place:
 * About (its facts table holds the details: work authorization, notice
 * period ...), the gaps from saved jobs and every section with its entries.
 * Each section loads its own data (see `useProfileSection`).
 */

"use client";

import React, { useMemo, useState } from "react";
import { useTranslations } from "next-intl";
import Alert from "@mui/material/Alert";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import CircularProgress from "@mui/material/CircularProgress";
import Typography from "@mui/material/Typography";
import AddCommentOutlinedIcon from "@mui/icons-material/AddCommentOutlined";
import { useUser } from "@auth0/nextjs-auth0";
import PageHeader from "@/components/ui/PageHeader";
import DocumentLayout, { type DocumentOutlineItem } from "@/components/ui/patterns/DocumentLayout";
import { useAddToChat } from "@/components/ui/AddToChatButton";
import ProfilePdfImportButton from "@/components/dashboard/profile/ProfilePdfImportButton";
import ProfilePhoto from "@/components/dashboard/profile/ProfilePhoto";
import ProfileSection from "@/components/dashboard/profile/document/ProfileSection";
import GapsPanel from "@/components/dashboard/profile/document/GapsPanel";
import { useSavedGaps } from "@/components/dashboard/profile/document/useSavedGaps";
import {
  aboutMeSchema,
  experienceSchema,
  educationSchema,
  skillsSchema,
  skillsSummarySchema,
  certificationsSchema,
  projectsSchema,
  publicationsSchema,
  awardsSchema,
  volunteerExperienceSchema,
} from "@/config/schemas";
import type { SectionSchema } from "@/types";
import { useLocalizedSchemas } from "@/components/dashboard/profile/localizeSchema";

interface SectionConfig {
  /** Backend section type (also the section's SWR key). */
  sectionType: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: SectionSchema<any>;
  /** The id the outline links to. */
  id: string;
  /** The key of its outline name (`app.profile.view.sections.<key>`) and, for a list section, its add button. */
  messageKey:
    | "about"
    | "experience"
    | "education"
    | "skillsSummary"
    | "skills"
    | "certifications"
    | "projects"
    | "publications"
    | "awards"
    | "volunteer";
  /** The key of its add button's message (`app.profile.view.sections.<key>.add`), for a list section. */
  addKey?: "experience" | "education" | "certifications" | "projects" | "publications" | "awards" | "volunteer";
}

const ABOUT: SectionConfig = { sectionType: "ABOUT_ME", schema: aboutMeSchema, id: "profile-about", messageKey: "about" };

// In the order the document shows them.
const SECTIONS: SectionConfig[] = [
  { sectionType: "EXPERIENCE", schema: experienceSchema, id: "profile-experience", messageKey: "experience", addKey: "experience" },
  { sectionType: "EDUCATION", schema: educationSchema, id: "profile-education", messageKey: "education", addKey: "education" },
  { sectionType: "SKILLS_SUMMARY", schema: skillsSummarySchema, id: "profile-skills-summary", messageKey: "skillsSummary" },
  { sectionType: "SKILLS", schema: skillsSchema, id: "profile-skills", messageKey: "skills" },
  { sectionType: "CERTIFICATIONS", schema: certificationsSchema, id: "profile-certifications", messageKey: "certifications", addKey: "certifications" },
  { sectionType: "PROJECTS", schema: projectsSchema, id: "profile-projects", messageKey: "projects", addKey: "projects" },
  { sectionType: "PUBLICATIONS", schema: publicationsSchema, id: "profile-publications", messageKey: "publications", addKey: "publications" },
  { sectionType: "AWARDS", schema: awardsSchema, id: "profile-awards", messageKey: "awards", addKey: "awards" },
  { sectionType: "VOLUNTEER_EXPERIENCE", schema: volunteerExperienceSchema, id: "profile-volunteer", messageKey: "volunteer", addKey: "volunteer" },
];

const ALL_SECTIONS = [ABOUT, ...SECTIONS];
const ALL_SCHEMAS = ALL_SECTIONS.map((section) => section.schema);

const GAPS_ID = "profile-gaps";

const ProfileView: React.FC = () => {
  const t = useTranslations("app.profile.view");
  const schemas = useLocalizedSchemas(ALL_SCHEMAS);
  const schemaOf = (section: SectionConfig) => schemas[ALL_SECTIONS.indexOf(section)];
  const { user: auth0User, isLoading: isAuthLoading } = useUser();
  const { gaps, error: gapsError, retry: retryGaps } = useSavedGaps();
  // The panel shows while there are gaps, and says so when they did not load.
  const showGaps = gaps.length > 0 || Boolean(gapsError);
  const addToChat = useAddToChat();
  // Entry and pending suggestion counts each section reports, for the outline.
  const [counts, setCounts] = useState<Record<string, { count: number; pending: number }>>({});

  const countSetters = useMemo(
    () =>
      Object.fromEntries(
        [ABOUT, ...SECTIONS].map(({ id }) => [
          id,
          (count: number, pending: number) =>
            setCounts((current) =>
              current[id]?.count === count && current[id]?.pending === pending ? current : { ...current, [id]: { count, pending } }
            ),
        ])
      ) as Record<string, (count: number, pending: number) => void>,
    []
  );

  // `pending` is the outline's dot and count for the section's pending suggestions.
  const outline: (DocumentOutlineItem & { pending?: number })[] = [
    { id: ABOUT.id, label: t("sections.about.label"), pending: counts[ABOUT.id]?.pending },
    ...(showGaps ? [{ id: GAPS_ID, label: t("gaps"), count: gaps.length }] : []),
    ...SECTIONS.map((section) => ({
      id: section.id,
      label: t(`sections.${section.messageKey}.label`),
      count: counts[section.id]?.count,
      pending: counts[section.id]?.pending,
    })),
  ];

  if (isAuthLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 2, height: "100%", py: 6 }}>
        <CircularProgress size={24} />
        <Typography sx={{ color: "text.secondary" }}>{t("loading")}</Typography>
      </Box>
    );
  }

  if (!auth0User) {
    return (
      <Alert severity="warning" sx={{ m: 2 }}>
        {t("loginRequired")}
      </Alert>
    );
  }

  return (
    // Positioned, so absolutely placed descendants (screen reader text in suggestions) scroll and clip with the page.
    <Box sx={{ height: "100%", overflow: "auto", position: "relative" }}>
      <DocumentLayout
        header={
          <PageHeader
            title={t("title")}
            description={t("description")}
            actions={
              <>
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<AddCommentOutlinedIcon />}
                  onClick={() =>
                    addToChat({ id: "profile", type: "profile", label: t("title"), data: { type: "profile", entry: t("title") } })
                  }
                >
                  {t("addToChat")}
                </Button>
                <ProfilePdfImportButton />
              </>
            }
          />
        }
        outline={outline}
      >
        <ProfilePhoto />
        <ProfileSection sectionType={ABOUT.sectionType} schema={schemaOf(ABOUT)} id={ABOUT.id} hideHeading onCount={countSetters[ABOUT.id]} />
        {showGaps && <GapsPanel gaps={gaps} id={GAPS_ID} error={gapsError} onRetry={retryGaps} />}
        {SECTIONS.map((section) => (
          <ProfileSection
            key={section.sectionType}
            sectionType={section.sectionType}
            schema={schemaOf(section)}
            id={section.id}
            addLabel={section.addKey ? t(`sections.${section.addKey}.add`) : undefined}
            onCount={countSetters[section.id]}
          />
        ))}
      </DocumentLayout>
    </Box>
  );
};

export default ProfileView;
