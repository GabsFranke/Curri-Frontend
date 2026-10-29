/**
 * ProfileView
 *
 * The profile as one document (`DocumentLayout`), read and edited in place:
 * About, the gaps from saved jobs, every section with its entries, and the
 * Details list. Each section loads its own data (see `useProfileSection`).
 */

"use client";

import React, { useMemo, useState } from "react";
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
import ProfileSection from "@/components/dashboard/profile/document/ProfileSection";
import ProfileDetails from "@/components/dashboard/profile/document/ProfileDetails";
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

interface SectionConfig {
  /** Backend section type (also the section's SWR key). */
  sectionType: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: SectionSchema<any>;
  /** The id the outline links to. */
  id: string;
  /** The outline's name for it. */
  label: string;
  /** The add button of a list section. */
  addLabel?: string;
}

const ABOUT: SectionConfig = { sectionType: "ABOUT_ME", schema: aboutMeSchema, id: "profile-about", label: "About" };

// In the order the document shows them.
const SECTIONS: SectionConfig[] = [
  { sectionType: "EXPERIENCE", schema: experienceSchema, id: "profile-experience", label: "Experience", addLabel: "Add a role" },
  { sectionType: "EDUCATION", schema: educationSchema, id: "profile-education", label: "Education", addLabel: "Add education" },
  { sectionType: "SKILLS_SUMMARY", schema: skillsSummarySchema, id: "profile-skills-summary", label: "Skills Summary" },
  { sectionType: "SKILLS", schema: skillsSchema, id: "profile-skills", label: "Skills" },
  { sectionType: "CERTIFICATIONS", schema: certificationsSchema, id: "profile-certifications", label: "Certifications", addLabel: "Add a certification" },
  { sectionType: "PROJECTS", schema: projectsSchema, id: "profile-projects", label: "Projects", addLabel: "Add a project" },
  { sectionType: "PUBLICATIONS", schema: publicationsSchema, id: "profile-publications", label: "Publications", addLabel: "Add a publication" },
  { sectionType: "AWARDS", schema: awardsSchema, id: "profile-awards", label: "Awards & Honors", addLabel: "Add an award" },
  {
    sectionType: "VOLUNTEER_EXPERIENCE",
    schema: volunteerExperienceSchema,
    id: "profile-volunteer",
    label: "Volunteer Experience",
    addLabel: "Add a volunteer role",
  },
];

const GAPS_ID = "profile-gaps";
const DETAILS_ID = "profile-details";

const ProfileView: React.FC = () => {
  const { user: auth0User, isLoading: isAuthLoading } = useUser();
  const { gaps, error: gapsError, retry: retryGaps } = useSavedGaps();
  // The panel shows while there are gaps, and says so when they did not load.
  const showGaps = gaps.length > 0 || Boolean(gapsError);
  const addToChat = useAddToChat();
  // Entry counts each section reports, for the outline.
  const [counts, setCounts] = useState<Record<string, number>>({});

  const countSetters = useMemo(
    () =>
      Object.fromEntries(
        [...SECTIONS.map((section) => section.id), DETAILS_ID].map((id) => [
          id,
          (count: number) => setCounts((current) => (current[id] === count ? current : { ...current, [id]: count })),
        ])
      ) as Record<string, (count: number) => void>,
    []
  );

  const outline: DocumentOutlineItem[] = [
    { id: ABOUT.id, label: ABOUT.label },
    ...(showGaps ? [{ id: GAPS_ID, label: "Gaps", count: gaps.length }] : []),
    ...SECTIONS.map((section) => ({ id: section.id, label: section.label, count: counts[section.id] })),
    { id: DETAILS_ID, label: "Details", count: counts[DETAILS_ID] },
  ];

  if (isAuthLoading) {
    return (
      <Box sx={{ display: "flex", justifyContent: "center", alignItems: "center", gap: 2, height: "100%", py: 6 }}>
        <CircularProgress size={24} />
        <Typography color="text.secondary">Loading profile...</Typography>
      </Box>
    );
  }

  if (!auth0User) {
    return (
      <Alert severity="warning" sx={{ m: 2 }}>
        Please log in to view and manage your profile.
      </Alert>
    );
  }

  return (
    // Positioned, so absolutely placed descendants (screen reader text in suggestions) scroll and clip with the page.
    <Box sx={{ height: "100%", overflow: "auto", position: "relative" }}>
      <DocumentLayout
        header={
          <PageHeader
            title="Your profile"
            description="Everything Curri knows about your work. Every CV is written from it, so it can be longer than any CV."
            actions={
              <>
                <Button
                  variant="outlined"
                  color="inherit"
                  startIcon={<AddCommentOutlinedIcon />}
                  onClick={() =>
                    addToChat({ id: "profile", type: "profile", label: "Your profile", data: { type: "profile", entry: "Your profile" } })
                  }
                >
                  Add to chat
                </Button>
                <ProfilePdfImportButton />
              </>
            }
          />
        }
        outline={outline}
      >
        <ProfileSection sectionType={ABOUT.sectionType} schema={ABOUT.schema} id={ABOUT.id} hideHeading />
        {showGaps && <GapsPanel gaps={gaps} id={GAPS_ID} error={gapsError} onRetry={retryGaps} />}
        {SECTIONS.map((section) => (
          <ProfileSection
            key={section.sectionType}
            sectionType={section.sectionType}
            schema={section.schema}
            id={section.id}
            addLabel={section.addLabel}
            onCount={countSetters[section.id]}
          />
        ))}
        <ProfileDetails sectionType={ABOUT.sectionType} id={DETAILS_ID} onCount={countSetters[DETAILS_ID]} />
      </DocumentLayout>
    </Box>
  );
};

export default ProfileView;
