"use client";

import React, { useEffect, useState } from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import Stack from "@mui/material/Stack";
import { SvgIconProps } from "@mui/material/SvgIcon";

import useSWR from "swr";
import { useApiClient } from "@/hooks/useApiClient";
import { useUser } from "@auth0/nextjs-auth0";
import { useProfileStore, ProfileStoreState } from "@/store/profileStore";
import {
  ProfileSectionState,
  AboutMeData,
  ExperienceItem,
  EducationItem,
  SkillItem,
  SkillsSummaryData,
  CertificationItem,
  ProjectItem,
  PublicationItem,
  AwardItem,
  VolunteerExperienceItem,
} from "@/store/profileSlices/types";

import ProfileSectionEditor from "@/components/features/profile/ProfileSectionEditor";
import ProfileHeaderPlaceholder from "./ProfileHeaderPlaceholder";
import ComingSoonPlaceholder from "./ComingSoonPlaceholder";

// Icons for sections (example, add all required)
import WorkIcon from "@mui/icons-material/Work";
import SchoolIcon from "@mui/icons-material/School";
import PersonIcon from "@mui/icons-material/Person";
import BuildIcon from "@mui/icons-material/Build";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import BookIcon from "@mui/icons-material/Book";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism";
import SummarizeIcon from "@mui/icons-material/Summarize";

interface ProfileSectionConfig<K extends keyof UserProfileDTO, TStoreData> {
  id: K;
  title: string;
  icon: React.ComponentType<SvgIconProps>;
  component: React.ComponentType<{
    sliceState: ProfileSectionState<TStoreData>;
  }>;
  isImplemented: boolean;
  dataSelector: (
    storeState: ProfileStoreState
  ) => ProfileSectionState<TStoreData>;
  itemCountSelector: (sliceState: ProfileSectionState<TStoreData>) => number;
  onAddNew?: () => void; // Optional handler to add a new item
}

// Union type for all possible TypedProfileSectionConfig variations
type AnyProfileSectionConfig =
  | ProfileSectionConfig<"aboutMe", AboutMeData>
  | ProfileSectionConfig<"experience", ExperienceItem[]>
  | ProfileSectionConfig<"education", EducationItem[]>
  | ProfileSectionConfig<"skills", SkillItem[]>
  | ProfileSectionConfig<"skillsSummary", SkillsSummaryData>
  | ProfileSectionConfig<"certifications", CertificationItem[]>
  | ProfileSectionConfig<"projects", ProjectItem[]>
  | ProfileSectionConfig<"publications", PublicationItem[]>
  | ProfileSectionConfig<"awards", AwardItem[]>
  | ProfileSectionConfig<"volunteerExperience", VolunteerExperienceItem[]>;

// Section components
import ExperienceSection from "@/components/features/profile/sections/ExperienceSection";
import AboutMeSection from "@/components/features/profile/sections/AboutMeSection";
import EducationSection from "@/components/features/profile/sections/EducationSection";
import SkillsSummarySectionComponent from "@/components/features/profile/sections/SkillsSummarySection";
import SkillsSectionComponent from "@/components/features/profile/sections/SkillsSection";
import CertificationsSectionComponent from "@/components/features/profile/sections/CertificationsSection";
import ProjectsSectionComponent from "@/components/features/profile/sections/ProjectsSection";
import PublicationsSectionComponent from "@/components/features/profile/sections/PublicationsSection"; // Added import
import AwardsSectionComponent from "@/components/features/profile/sections/AwardsSection"; // Import the actual AwardsSection
import { UserProfileDTO } from "@/components/features/profile/types/profile.dto.types";
import { dequal } from "dequal";

interface PlaceholderSectionProps<T> {
  sliceState: ProfileSectionState<T>;
}

// Placeholder for VolunteerExperience, AwardsSection is now real
const VolunteerExperienceSection: React.FC<
  PlaceholderSectionProps<VolunteerExperienceItem[]>
> = () => <ComingSoonPlaceholder sectionTitle="Volunteer Experience" />;

// Props for the generic content renderer
interface TypedSectionContentRendererProps<
  K extends keyof UserProfileDTO,
  TStoreData
> {
  config: ProfileSectionConfig<K, TStoreData>;
  expandedSections: Partial<Record<keyof UserProfileDTO, boolean>>;
  toggleSection: (sectionId: keyof UserProfileDTO) => void;
  isFetchingProfileSWR: boolean;
}

// Generic component to handle the actual rendering and store subscription
const TypedSectionContentRenderer = <
  K extends keyof UserProfileDTO,
  TStoreData
>({
  config,
  expandedSections,
  toggleSection,
  isFetchingProfileSWR,
}: TypedSectionContentRendererProps<K, TStoreData>) => {
  const sectionStoreData = useProfileStore(config.dataSelector);

  const itemCount = (
    config.itemCountSelector as (s: typeof sectionStoreData) => number
  )(sectionStoreData);

  const SpecificComponent = config.component as React.ComponentType<{
    sliceState: typeof sectionStoreData;
  }>;

  return (
    <ProfileSectionEditor
      key={config.id}
      sectionId={config.id}
      title={config.title}
      icon={config.icon}
      itemCount={itemCount}
      isExpanded={!!expandedSections[config.id]}
      onToggleExpanded={() => toggleSection(config.id)}
      isLoading={sectionStoreData.isLoading || isFetchingProfileSWR}
      error={sectionStoreData.error || null}
      isImplemented={config.isImplemented}
      onAddNew={config.onAddNew}
    >
      {config.isImplemented ? (
        <SpecificComponent sliceState={sectionStoreData} />
      ) : (
        <ComingSoonPlaceholder sectionTitle={config.title} />
      )}
    </ProfileSectionEditor>
  );
};

// SectionRenderer now acts as a dispatcher to provide type safety
interface SectionRendererProps {
  config: AnyProfileSectionConfig; // Still takes the union type
  expandedSections: Partial<Record<keyof UserProfileDTO, boolean>>;
  toggleSection: (sectionId: keyof UserProfileDTO) => void;
  isFetchingProfileSWR: boolean;
}

// SectionRenderer now acts as a dispatcher
const SectionRenderer: React.FC<SectionRendererProps> = ({
  config,
  expandedSections,
  toggleSection,
  isFetchingProfileSWR,
}) => {
  // Use type guards to narrow down the config type before passing to TypedSectionContentRenderer
  // This ensures config.dataSelector is correctly typed for useProfileStore
  if (config.id === "aboutMe") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "experience") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "education") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "skillsSummary") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "skills") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "certifications") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "projects") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "publications") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "awards") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }
  if (config.id === "volunteerExperience") {
    return (
      <TypedSectionContentRenderer
        config={config}
        expandedSections={expandedSections}
        toggleSection={toggleSection}
        isFetchingProfileSWR={isFetchingProfileSWR}
      />
    );
  }

  // Fallback or should not happen if config.id is always a valid keyof UserProfileDTO
  return null;
};

const ProfileView = () => {
  const { user: auth0User, isLoading: isAuthLoading } = useUser();
  const { fetchUserProfile, isAuthLoading: apiClientAuthLoading } =
    useApiClient();

  const swrKey =
    auth0User && !isAuthLoading && !apiClientAuthLoading
      ? "/users/me/profile"
      : null;

  const {
    data: userProfile,
    error: fetchError,
    isLoading: isFetchingProfileSWR,
  } = useSWR<UserProfileDTO>(swrKey, fetchUserProfile, {
    shouldRetryOnError: false,
    revalidateOnFocus: false,
    compare: dequal,
  });
  const isFetchingProfile =
    isAuthLoading || apiClientAuthLoading || (swrKey && isFetchingProfileSWR);

  // Select actions individually to ensure stable references
  const loadAboutMe = useProfileStore((state) => state.loadAboutMe);
  const loadExperience = useProfileStore((state) => state.loadExperience);
  const loadEducation = useProfileStore((state) => state.loadEducation);
  const loadSkills = useProfileStore((state) => state.loadSkills);
  const loadSkillsSummary = useProfileStore((state) => state.loadSkillsSummary);
  const loadCertifications = useProfileStore(
    (state) => state.loadCertifications
  );
  const loadProjects = useProfileStore((state) => state.loadProjects);
  const loadPublications = useProfileStore((state) => state.loadPublications);
  const loadAwards = useProfileStore((state) => state.loadAwards);
  const loadVolunteerExperience = useProfileStore(
    (state) => state.loadVolunteerExperience
  );

  // Load fetched data into the store (existing logic)
  useEffect(() => {
    if (userProfile?.aboutMe) loadAboutMe(userProfile.aboutMe);
    if (userProfile?.experience) loadExperience(userProfile.experience);
    if (userProfile?.education) loadEducation(userProfile.education);
    if (userProfile?.skills) loadSkills(userProfile.skills);
    if (userProfile?.skillsSummary)
      loadSkillsSummary(userProfile.skillsSummary);
    if (userProfile?.certifications)
      loadCertifications(userProfile.certifications);
    if (userProfile?.projects) loadProjects(userProfile.projects);
    if (userProfile?.publications) loadPublications(userProfile.publications);
    if (userProfile?.awards) loadAwards(userProfile.awards);
    if (userProfile?.volunteerExperience)
      loadVolunteerExperience(userProfile.volunteerExperience);
  }, [
    userProfile,
    loadAboutMe,
    loadExperience,
    loadEducation,
    loadSkills,
    loadSkillsSummary,
    loadCertifications,
    loadProjects,
    loadPublications,
    loadAwards,
    loadVolunteerExperience,
  ]);

  const [expandedSections, setExpandedSections] = useState<
    Partial<Record<keyof UserProfileDTO, boolean>>
  >({
    aboutMe: true,
  });

  const toggleSection = (sectionId: keyof UserProfileDTO) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  // Profile Sections Configuration
  const profileSectionsConfig: AnyProfileSectionConfig[] = [
    {
      id: "aboutMe",
      title: "About Me",
      icon: PersonIcon,
      component: AboutMeSection,
      isImplemented: true,
      dataSelector: (s: ProfileStoreState) => s.aboutMe,
      itemCountSelector: (slice: ProfileSectionState<AboutMeData>) =>
        slice.workingCopy ? 1 : 0,
    },
    {
      id: "experience",
      title: "Work Experience",
      icon: WorkIcon,
      component: ExperienceSection,
      isImplemented: true,
      dataSelector: (s: ProfileStoreState) => s.experience,
      itemCountSelector: (slice: ProfileSectionState<ExperienceItem[]>) =>
        slice.workingCopy?.length || 0,
      onAddNew: () => useProfileStore.getState().openExperienceItemModal(),
    },
    {
      id: "education",
      title: "Education",
      icon: SchoolIcon,
      component: EducationSection, // Now uses the imported component
      isImplemented: true, // Mark as implemented
      dataSelector: (s: ProfileStoreState) => s.education,
      itemCountSelector: (slice: ProfileSectionState<EducationItem[]>) =>
        slice.workingCopy?.length || 0,
      onAddNew: () => useProfileStore.getState().openEducationItemModal(),
    },
    {
      id: "skillsSummary",
      title: "Skills Summary",
      icon: SummarizeIcon, // Changed Icon
      component: SkillsSummarySectionComponent, // Use imported component
      isImplemented: true, // Mark as implemented
      dataSelector: (s: ProfileStoreState) => s.skillsSummary,
      itemCountSelector: (slice: ProfileSectionState<SkillsSummaryData>) =>
        // Check if description exists and is not empty for single-entry sections
        slice.workingCopy?.description &&
        slice.workingCopy.description.trim() !== ""
          ? 1
          : 0,
    },
    {
      id: "skills",
      title: "Skills",
      icon: BuildIcon,
      component: SkillsSectionComponent, // Use imported component
      isImplemented: true, // Mark as implemented
      dataSelector: (s: ProfileStoreState) => s.skills,
      itemCountSelector: (slice: ProfileSectionState<SkillItem[]>) =>
        slice.workingCopy?.length || 0,
      onAddNew: () => useProfileStore.getState().openSkillItemModal(), // Add onAddNew handler
    },
    {
      id: "certifications",
      title: "Certifications",
      icon: CardMembershipIcon,
      component: CertificationsSectionComponent, // Use imported actual component
      isImplemented: true, // Mark as implemented
      dataSelector: (s: ProfileStoreState) => s.certifications,
      itemCountSelector: (slice: ProfileSectionState<CertificationItem[]>) =>
        slice.workingCopy?.length || 0,
      onAddNew: () => useProfileStore.getState().openCertificationItemModal(), // Add onAddNew handler
    },
    {
      id: "projects",
      title: "Projects",
      icon: AccountTreeIcon,
      component: ProjectsSectionComponent, // Use imported actual component
      isImplemented: true, // Mark as implemented
      dataSelector: (s: ProfileStoreState) => s.projects,
      itemCountSelector: (slice: ProfileSectionState<ProjectItem[]>) =>
        slice.workingCopy?.length || 0,
      onAddNew: () => useProfileStore.getState().openProjectItemModal(), // Add onAddNew handler
    },
    {
      id: "publications",
      title: "Publications",
      icon: BookIcon,
      component: PublicationsSectionComponent,
      isImplemented: true,
      dataSelector: (s: ProfileStoreState) => s.publications,
      itemCountSelector: (slice: ProfileSectionState<PublicationItem[]>) =>
        slice.workingCopy?.length || 0,
      onAddNew: () => useProfileStore.getState().openPublicationItemModal(),
    },
    {
      id: "awards",
      title: "Awards & Honors",
      icon: EmojiEventsIcon,
      component: AwardsSectionComponent, // Use the actual imported component
      isImplemented: true, // Mark as implemented
      dataSelector: (s: ProfileStoreState) => s.awards,
      itemCountSelector: (
        slice: ProfileSectionState<AwardItem[]> // This selector receives the AwardsDataState
      ) => slice.workingCopy?.length || 0,
      onAddNew: () => useProfileStore.getState().openAwardItemModal(), // Add onAddNew handler
    },
    {
      id: "volunteerExperience",
      title: "Volunteer Experience",
      icon: VolunteerActivismIcon,
      component: VolunteerExperienceSection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.volunteerExperience,
      itemCountSelector: (
        slice: ProfileSectionState<VolunteerExperienceItem[]>
      ) => slice.workingCopy?.length || 0,
    },
  ];

  if (isFetchingProfile) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "calc(100vh - 120px)", // Adjust height considering potential navbar/header
        }}
      >
        <CircularProgress />
        <Typography sx={{ ml: 2 }} color="text.secondary">
          Loading profile...
        </Typography>
      </Box>
    );
  }

  if (fetchError) {
    return (
      <Alert severity="error" sx={{ m: 2, borderRadius: 1.5 }}>
        Error loading profile: {fetchError.message}. Please try refreshing the
        page.
      </Alert>
    );
  }

  if (!userProfile && !isAuthLoading && auth0User) {
    // Check if user is authenticated but no profile data
    return (
      <Box sx={{ p: 3 }}>
        <Alert severity="info" sx={{ borderRadius: 1.5 }}>
          No profile data found. You can start by adding your information in the
          sections below.
        </Alert>
      </Box>
    );
  }

  if (!auth0User && !isAuthLoading) {
    // User not authenticated
    return (
      <Alert severity="warning" sx={{ m: 2, borderRadius: 1.5 }}>
        Please log in to view and manage your profile.
      </Alert>
    );
  }

  return (
    <Box sx={{ mx: "auto", p: { xs: 1, sm: 2, md: 3 } }}>
      <ProfileHeaderPlaceholder />

      <Stack spacing={2}>
        {profileSectionsConfig.map((config) => (
          <SectionRenderer
            key={config.id}
            config={config}
            expandedSections={expandedSections}
            toggleSection={toggleSection}
            isFetchingProfileSWR={isFetchingProfileSWR}
          />
        ))}
      </Stack>
      {/* Global Snackbar/Notification system can be added here */}
    </Box>
  );
};

export default ProfileView;
