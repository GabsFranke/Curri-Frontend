"use client";

import React, { useEffect, useState, useMemo, useCallback } from "react";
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
  onSave?: () => void;
  onDiscard?: () => void;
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
import ExperienceSection from "@/components/dashboard/profile/sections/ExperienceSection";
import AboutMeSection from "@/components/dashboard/profile/sections/AboutMeSection";
import EducationSection from "@/components/dashboard/profile/sections/EducationSection";
import SkillsSummarySectionComponent from "@/components/dashboard/profile/sections/SkillsSummarySection";
import SkillsSectionComponent from "@/components/dashboard/profile/sections/SkillsSection";
import CertificationsSectionComponent from "@/components/dashboard/profile/sections/CertificationsSection";
import ProjectsSectionComponent from "@/components/dashboard/profile/sections/ProjectsSection";
import PublicationsSectionComponent from "@/components/dashboard/profile/sections/PublicationsSection";
import AwardsSectionComponent from "@/components/dashboard/profile/sections/AwardsSection";
import VolunteerExperienceSectionComponent from "@/components/dashboard/profile/sections/VolunteerExperienceSection"; // Import the actual component
import { UserProfileDTO } from "@/components/dashboard/profile/types/profile.dto.types";
import { dequal } from "dequal";
import { useShallow } from "zustand/react/shallow";
import ProfileSectionEditor from "../profile/ProfileSectionEditor";
import ProfileHeaderPlaceholder from "../profile/ProfileHeaderPlaceholder";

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
  const sectionStoreData = useProfileStore(useShallow(config.dataSelector));

  const itemCount = useMemo(
    () =>
      (config.itemCountSelector as (s: typeof sectionStoreData) => number)(
        sectionStoreData
      ),
    [sectionStoreData, config.itemCountSelector]
  );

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
      onSave={config.onSave}
      onDiscard={config.onDiscard}
      hasActiveSuggestions={sectionStoreData.hasActiveSuggestions}
    >
      {config.isImplemented ? (
        <SpecificComponent sliceState={sectionStoreData} />
      ) : (
        <></>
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
  const {
    fetchUserProfile,
    isAuthLoading: apiClientAuthLoading,
    bulkUpdateExperience,
    bulkUpdateEducation,
    bulkUpdateSkills,
    bulkUpdateCertifications,
    bulkUpdateProjects,
    bulkUpdatePublications,
    bulkUpdateAwards,
    bulkUpdateVolunteerExperience,
  } = useApiClient();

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
  const {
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
    openExperienceItemModal,
    openEducationItemModal,
    openSkillItemModal,
    openCertificationItemModal,
    openProjectItemModal,
    openPublicationItemModal,
    openAwardItemModal,
    openVolunteerExperienceItemModal,
    saveExperienceChanges,
    discardExperienceChanges,
    saveAboutMeChanges,
    discardAboutMeChanges,
    saveSkillsSummaryChanges,
    discardSkillsSummaryChanges,
    saveSkillsChanges,
    discardSkillsChanges,
    saveEducationChanges,
    discardEducationChanges,
    saveCertificationsChanges,
    discardCertificationsChanges,
    saveProjectsChanges,
    discardProjectsChanges,
    savePublicationsChanges,
    discardPublicationsChanges,
    saveAwardsChanges,
    discardAwardsChanges,
    saveVolunteerExperienceChanges,
    discardVolunteerExperienceChanges,
  } = useProfileStore(
    useShallow((s) => ({
      loadAboutMe: s.loadAboutMe,
      loadExperience: s.loadExperience,
      loadEducation: s.loadEducation,
      loadSkills: s.loadSkills,
      loadSkillsSummary: s.loadSkillsSummary,
      loadCertifications: s.loadCertifications,
      loadProjects: s.loadProjects,
      loadPublications: s.loadPublications,
      loadAwards: s.loadAwards,
      loadVolunteerExperience: s.loadVolunteerExperience,
      openExperienceItemModal: s.openExperienceItemModal,
      openEducationItemModal: s.openEducationItemModal,
      openSkillItemModal: s.openSkillItemModal,
      openCertificationItemModal: s.openCertificationItemModal,
      openProjectItemModal: s.openProjectItemModal,
      openPublicationItemModal: s.openPublicationItemModal,
      openAwardItemModal: s.openAwardItemModal,
      openVolunteerExperienceItemModal: s.openVolunteerExperienceItemModal,
      saveExperienceChanges: s.saveExperienceChanges,
      discardExperienceChanges: s.discardExperienceChanges,
      saveAboutMeChanges: s.saveAboutMeChanges,
      discardAboutMeChanges: s.discardAboutMeChanges,
      saveSkillsSummaryChanges: s.saveSkillsSummaryChanges,
      discardSkillsSummaryChanges: s.discardSkillsSummaryChanges,
      saveSkillsChanges: s.saveSkillsChanges,
      discardSkillsChanges: s.discardSkillsChanges,
      saveEducationChanges: s.saveEducationChanges,
      discardEducationChanges: s.discardEducationChanges,
      saveCertificationsChanges: s.saveCertificationsChanges,
      discardCertificationsChanges: s.discardCertificationsChanges,
      saveProjectsChanges: s.saveProjectsChanges,
      discardProjectsChanges: s.discardProjectsChanges,
      savePublicationsChanges: s.savePublicationsChanges,
      discardPublicationsChanges: s.discardPublicationsChanges,
      saveAwardsChanges: s.saveAwardsChanges,
      discardAwardsChanges: s.discardAwardsChanges,
      saveVolunteerExperienceChanges: s.saveVolunteerExperienceChanges,
      discardVolunteerExperienceChanges: s.discardVolunteerExperienceChanges,
    }))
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

  // Create wrapper functions to match the expected onSave signature
  const handleExperienceSave = useCallback(
    () => saveExperienceChanges(bulkUpdateExperience),
    [saveExperienceChanges, bulkUpdateExperience]
  );
  const handleEducationSave = useCallback(
    () => saveEducationChanges(bulkUpdateEducation),
    [saveEducationChanges, bulkUpdateEducation]
  );
  const handleSkillsSave = useCallback(
    () => saveSkillsChanges(bulkUpdateSkills),
    [saveSkillsChanges, bulkUpdateSkills]
  );
  const handleCertificationsSave = useCallback(
    () => saveCertificationsChanges(bulkUpdateCertifications),
    [saveCertificationsChanges, bulkUpdateCertifications]
  );
  const handleProjectsSave = useCallback(
    () => saveProjectsChanges(bulkUpdateProjects),
    [saveProjectsChanges, bulkUpdateProjects]
  );
  const handlePublicationsSave = useCallback(
    () => savePublicationsChanges(bulkUpdatePublications),
    [savePublicationsChanges, bulkUpdatePublications]
  );
  const handleAwardsSave = useCallback(
    () => saveAwardsChanges(bulkUpdateAwards),
    [saveAwardsChanges, bulkUpdateAwards]
  );
  const handleVolunteerExperienceSave = useCallback(
    () => saveVolunteerExperienceChanges(bulkUpdateVolunteerExperience),
    [saveVolunteerExperienceChanges, bulkUpdateVolunteerExperience]
  );

  // Profile Sections Configuration
  const profileSectionsConfig = useMemo(
    (): AnyProfileSectionConfig[] => [
      {
        id: "aboutMe",
        title: "About Me",
        icon: PersonIcon,
        component: AboutMeSection,
        isImplemented: true,
        dataSelector: (s: ProfileStoreState) => s.aboutMe,
        itemCountSelector: (slice: ProfileSectionState<AboutMeData>) =>
          slice.workingCopy ? 1 : 0,
        onSave: saveAboutMeChanges,
        onDiscard: discardAboutMeChanges,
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
        onAddNew: openExperienceItemModal,
        onSave: handleExperienceSave,
        onDiscard: discardExperienceChanges,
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
        onAddNew: openEducationItemModal,
        onSave: handleEducationSave,
        onDiscard: discardEducationChanges,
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
        onSave: saveSkillsSummaryChanges,
        onDiscard: discardSkillsSummaryChanges,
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
        onAddNew: openSkillItemModal,
        onSave: handleSkillsSave,
        onDiscard: discardSkillsChanges,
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
        onAddNew: openCertificationItemModal,
        onSave: handleCertificationsSave,
        onDiscard: discardCertificationsChanges,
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
        onAddNew: openProjectItemModal,
        onSave: handleProjectsSave,
        onDiscard: discardProjectsChanges,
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
        onAddNew: openPublicationItemModal,
        onSave: handlePublicationsSave,
        onDiscard: discardPublicationsChanges,
      },
      {
        id: "awards",
        title: "Awards & Honors",
        icon: EmojiEventsIcon,
        component: AwardsSectionComponent, // Use the actual imported component
        isImplemented: true,
        dataSelector: (s: ProfileStoreState) => s.awards,
        itemCountSelector: (slice: ProfileSectionState<AwardItem[]>) =>
          slice.workingCopy?.length || 0,
        onAddNew: openAwardItemModal,
        onSave: handleAwardsSave,
        onDiscard: discardAwardsChanges,
      },
      {
        id: "volunteerExperience",
        title: "Volunteer Experience",
        icon: VolunteerActivismIcon,
        component: VolunteerExperienceSectionComponent, // Use the actual imported component
        isImplemented: true, // Mark as implemented
        dataSelector: (s: ProfileStoreState) => s.volunteerExperience,
        itemCountSelector: (
          slice: ProfileSectionState<VolunteerExperienceItem[]>
        ) => slice.workingCopy?.length || 0,
        onAddNew: openVolunteerExperienceItemModal,
        onSave: handleVolunteerExperienceSave,
        onDiscard: discardVolunteerExperienceChanges,
      },
    ],
    [
      openExperienceItemModal,
      openEducationItemModal,
      openSkillItemModal,
      openCertificationItemModal,
      openProjectItemModal,
      openPublicationItemModal,
      openAwardItemModal,
      openVolunteerExperienceItemModal,
      handleExperienceSave,
      discardExperienceChanges,
      saveAboutMeChanges,
      discardAboutMeChanges,
      saveSkillsSummaryChanges,
      discardSkillsSummaryChanges,
      handleSkillsSave,
      discardSkillsChanges,
      handleEducationSave,
      discardEducationChanges,
      handleCertificationsSave,
      discardCertificationsChanges,
      handleProjectsSave,
      discardProjectsChanges,
      handlePublicationsSave,
      discardPublicationsChanges,
      handleAwardsSave,
      discardAwardsChanges,
      handleVolunteerExperienceSave,
      discardVolunteerExperienceChanges,
    ]
  );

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
    <Box sx={{ height: "100vh", overflow: "auto" }}>
      <ProfileHeaderPlaceholder />
      <Box sx={{ mt: 2 }}>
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
      </Box>
      {/* Global Snackbar/Notification system can be added here */}
    </Box>
  );
};

export default ProfileView;
