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
import StarIcon from "@mui/icons-material/Star";
import BuildIcon from "@mui/icons-material/Build";
import CardMembershipIcon from "@mui/icons-material/CardMembership";
import AccountTreeIcon from "@mui/icons-material/AccountTree";
import BookIcon from "@mui/icons-material/Book";
import EmojiEventsIcon from "@mui/icons-material/EmojiEvents";
import VolunteerActivismIcon from "@mui/icons-material/VolunteerActivism";

// Define a type for the full user profile data fetched from the API
interface UserProfileDTO {
  aboutMe: AboutMeData;
  experience: ExperienceItem[];
  education: EducationItem[];
  skills: SkillItem[];
  skillsSummary: SkillsSummaryData;
  certifications: CertificationItem[];
  projects: ProjectItem[];
  publications: PublicationItem[];
  awards: AwardItem[];
  volunteerExperience: VolunteerExperienceItem[];
}

// Section Configuration Type
interface ProfileSectionConfig {
  id: keyof UserProfileDTO; // Simplified: all sections should map to UserProfileDTO keys
  title: string;
  icon: React.ComponentType<SvgIconProps>;
  component: React.ComponentType<any>; // Specific section component
  isImplemented: boolean;
  dataSelector: (storeState: ProfileStoreState) => any; // Function to select data from store
  itemCountSelector?: (data: any) => number; // Function to count items from selected data
}

// Import actual section components (some are placeholders for now)
import ExperienceSection from "@/components/features/profile/sections/ExperienceSection";
import AboutMeSection from "@/components/features/profile/sections/AboutMeSection"; // Import actual component
// Placeholders for other sections - these would be actual components
const EducationSection = () => (
  <ComingSoonPlaceholder sectionTitle="Education" />
);
const SkillsSummarySection = () => (
  <ComingSoonPlaceholder sectionTitle="Skills Summary" />
);
const SkillsSection = () => <ComingSoonPlaceholder sectionTitle="Skills" />;
const CertificationsSection = () => (
  <ComingSoonPlaceholder sectionTitle="Certifications" />
);
const ProjectsSection = () => <ComingSoonPlaceholder sectionTitle="Projects" />;
const PublicationsSection = () => (
  <ComingSoonPlaceholder sectionTitle="Publications" />
);
const AwardsSection = () => <ComingSoonPlaceholder sectionTitle="Awards" />;
const VolunteerExperienceSection = () => (
  <ComingSoonPlaceholder sectionTitle="Volunteer Experience" />
);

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

  const store = useProfileStore();

  const [expandedSections, setExpandedSections] = useState<
    Record<string, boolean>
  >({
    experience: true, // Default experience to expanded
  });

  const toggleSection = (sectionId: string) => {
    setExpandedSections((prev) => ({
      ...prev,
      [sectionId]: !prev[sectionId],
    }));
  };

  // Profile Sections Configuration
  const profileSectionsConfig: ProfileSectionConfig[] = [
    {
      id: "aboutMe", // Changed from "customAboutMe"
      title: "About Me",
      icon: PersonIcon,
      component: AboutMeSection, // Now points to the actual component
      isImplemented: true, // Marked as implemented
      dataSelector: (s: ProfileStoreState) => s.aboutMe,
      itemCountSelector: () => 1, // Always render AboutMeSection, it handles its own empty/view state.
    },
    {
      id: "experience",
      title: "Work Experience",
      icon: WorkIcon,
      component: ExperienceSection,
      isImplemented: true,
      dataSelector: (s: ProfileStoreState) => s.experience,
      itemCountSelector: (data) =>
        (data.workingCopy as ExperienceItem[])?.length || 0,
    },
    {
      id: "education",
      title: "Education",
      icon: SchoolIcon,
      component: EducationSection, // Replace with actual component
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.education,
      itemCountSelector: (data) =>
        (data.workingCopy as EducationItem[])?.length || 0,
    },
    {
      id: "skillsSummary", // Changed from "customSkillsSummary"
      title: "Skills Summary",
      icon: StarIcon,
      component: SkillsSummarySection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.skillsSummary,
      itemCountSelector: () => 1, // Always render SkillsSummarySection for consistency, it handles its own empty/view state.
    },
    {
      id: "skills",
      title: "Skills",
      icon: BuildIcon,
      component: SkillsSection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.skills,
      itemCountSelector: (data) =>
        (data.workingCopy as SkillItem[])?.length || 0,
    },
    {
      id: "certifications",
      title: "Certifications",
      icon: CardMembershipIcon,
      component: CertificationsSection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.certifications,
      itemCountSelector: (data) =>
        (data.workingCopy as CertificationItem[])?.length || 0,
    },
    {
      id: "projects",
      title: "Projects",
      icon: AccountTreeIcon,
      component: ProjectsSection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.projects,
      itemCountSelector: (data) =>
        (data.workingCopy as ProjectItem[])?.length || 0,
    },
    {
      id: "publications",
      title: "Publications",
      icon: BookIcon,
      component: PublicationsSection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.publications,
      itemCountSelector: (data) =>
        (data.workingCopy as PublicationItem[])?.length || 0,
    },
    {
      id: "awards",
      title: "Awards & Honors",
      icon: EmojiEventsIcon,
      component: AwardsSection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.awards,
      itemCountSelector: (data) =>
        (data.workingCopy as AwardItem[])?.length || 0,
    },
    {
      id: "volunteerExperience",
      title: "Volunteer Experience",
      icon: VolunteerActivismIcon,
      component: VolunteerExperienceSection,
      isImplemented: false,
      dataSelector: (s: ProfileStoreState) => s.volunteerExperience,
      itemCountSelector: (data) =>
        (data.workingCopy as VolunteerExperienceItem[])?.length || 0,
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
        {profileSectionsConfig.map((sectionConfig) => {
          const sectionStoreData = sectionConfig.dataSelector(store);
          const itemCount = sectionConfig.itemCountSelector
            ? sectionConfig.itemCountSelector(sectionStoreData)
            : (sectionStoreData?.workingCopy as any[])?.length || 0;

          return (
            <ProfileSectionEditor
              key={sectionConfig.id}
              sectionId={sectionConfig.id}
              title={sectionConfig.title}
              icon={sectionConfig.icon}
              itemCount={itemCount}
              isExpanded={!!expandedSections[sectionConfig.id]}
              onToggleExpanded={toggleSection}
              isLoading={sectionStoreData?.isLoading || isFetchingProfileSWR} // Combine global and section-specific loading
              error={sectionStoreData?.error || null}
              isImplemented={sectionConfig.isImplemented}
            >
              {/* Render the actual section component or a placeholder */}
              {sectionConfig.isImplemented ? (
                <sectionConfig.component />
              ) : (
                <ComingSoonPlaceholder sectionTitle={sectionConfig.title} />
              )}
            </ProfileSectionEditor>
          );
        })}
      </Stack>
      {/* Global Snackbar/Notification system can be added here */}
    </Box>
  );
};

export default ProfileView;
