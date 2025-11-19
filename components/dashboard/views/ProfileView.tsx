/**
 * ProfileView Component
 * 
 * Main profile management view using the new dynamic component system.
 * Renders all profile sections using schema-driven DynamicSection components.
 * 
 * Features:
 * - Schema-driven section rendering
 * - Version-aware data management
 * - Loading and error states
 * - Responsive layout
 * 
 */

"use client";

import React from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";

import { useUser } from "@auth0/nextjs-auth0";
import { DynamicSection } from "@/components/dashboard/profile/dynamic/DynamicSection";
import ProfileHeaderPlaceholder from "../profile/ProfileHeaderPlaceholder";

// Import all section schemas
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
import { SectionSchema } from "@/types";

// ==================== TYPES ====================

/**
 * Section configuration for rendering
 */
interface SectionConfig {
  /** Section type identifier (matches backend SectionType enum) */
  sectionType: string;
  
  /** Section schema */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  schema: SectionSchema<any>; // Generic schema type - using any to allow all schema types
}

// ==================== COMPONENT ====================

/**
 * ProfileView Component
 * 
 * Main profile management view using dynamic schema-driven sections.
 */
const ProfileView: React.FC = () => {
  const { user: auth0User, isLoading: isAuthLoading } = useUser();

  // Define section configurations with schemas
  // Order determines display order
  const sectionConfigs: SectionConfig[] = [
    {
      sectionType: 'ABOUT_ME',
      schema: aboutMeSchema,
    },
    {
      sectionType: 'EXPERIENCE',
      schema: experienceSchema,
    },
    {
      sectionType: 'EDUCATION',
      schema: educationSchema,
    },
    {
      sectionType: 'SKILLS_SUMMARY',
      schema: skillsSummarySchema,
    },
    {
      sectionType: 'SKILLS',
      schema: skillsSchema,
    },
    {
      sectionType: 'CERTIFICATIONS',
      schema: certificationsSchema,
    },
    {
      sectionType: 'PROJECTS',
      schema: projectsSchema,
    },
    {
      sectionType: 'PUBLICATIONS',
      schema: publicationsSchema,
    },
    {
      sectionType: 'AWARDS',
      schema: awardsSchema,
    },
    {
      sectionType: 'VOLUNTEER_EXPERIENCE',
      schema: volunteerExperienceSchema,
    },
  ];

  // Loading state
  if (isAuthLoading) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "calc(100vh - 120px)",
        }}
      >
        <CircularProgress />
        <Typography sx={{ ml: 2 }} color="text.secondary">
          Loading profile...
        </Typography>
      </Box>
    );
  }

  // Not authenticated
  if (!auth0User) {
    return (
      <Alert severity="warning" sx={{ m: 2, borderRadius: 1.5 }}>
        Please log in to view and manage your profile.
      </Alert>
    );
  }

  // Render profile sections
  return (
    <Box sx={{ height: "100vh", overflow: "auto" }}>
      <ProfileHeaderPlaceholder />
      <Box sx={{ mt: 2, px: { xs: 2, sm: 3 }, pb: 4 }}>
        <Stack spacing={3}>
          {sectionConfigs.map((config) => (
            <DynamicSection
              key={config.sectionType}
              sectionType={config.sectionType}
              schema={config.schema}
              defaultExpanded={config.sectionType === 'ABOUT_ME'}
            />
          ))}
        </Stack>
      </Box>
    </Box>
  );
};

export default ProfileView;
