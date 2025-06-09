"use client";

import React, { useEffect } from "react";
import Typography from "@mui/material/Typography";
import Box from "@mui/material/Box";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import useSWR from "swr";
import { useApiClient } from "@/hooks/useApiClient";
import { useUser } from "@auth0/nextjs-auth0";
import { useProfileStore } from "@/store/profileStore";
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
import logger from "@/lib/logger";
import ExperienceSection from "@/components/features/profile/sections/ExperienceSection";

// Import new dedicated section components (to be created)
// import AboutMeSection from "@/components/features/profile/sections/AboutMeSection";
// import EducationSection from "@/components/features/profile/sections/EducationSection";
// import SkillsSummarySection from "@/components/features/profile/sections/SkillsSummarySection";
// import SkillsSection from "@/components/features/profile/sections/SkillsSection";
// import CertificationsSection from "@/components/features/profile/sections/CertificationsSection";
// import ProjectsSection from "@/components/features/profile/sections/ProjectsSection";
// import PublicationsSection from "@/components/features/profile/sections/PublicationsSection";
// import AwardsSection from "@/components/features/profile/sections/AwardsSection";
// import VolunteerExperienceSection from "@/components/features/profile/sections/VolunteerExperienceSection";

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

// SWR fetcher function
const ProfileView = () => {
  const { user: auth0User, isLoading: isAuthLoading } = useUser();
  const {
    fetchUserProfile,
    updateUserProfileSection,
    isAuthLoading: apiClientAuthLoading,
  } = useApiClient();

  // The key for SWR. Pass null if user is not authenticated to prevent fetching.
  const swrKey =
    auth0User && !isAuthLoading && !apiClientAuthLoading
      ? "/users/me/profile"
      : null;

  const {
    data: userProfile,
    error: fetchError,
    isLoading: isFetchingProfileSWR,
    mutate: mutateProfile,
  } = useSWR<UserProfileDTO>(
    swrKey,
    fetchUserProfile, // Pass the method directly as the fetcher
    { shouldRetryOnError: false, revalidateOnFocus: false }
  );

  const isFetchingProfile =
    isAuthLoading || apiClientAuthLoading || (swrKey && isFetchingProfileSWR);

  const {
    aboutMe,
    loadAboutMe,
    updateAboutMeWorkingCopy,
    revertAboutMe,
    markAboutMePersisted,
    // Experience state and actions
    experience,
    loadExperience,
    // updateExperienceItemWorkingCopy, // For individual item forms later
    // addExperienceItemWorkingCopy,    // For "add new" functionality later
    // deleteExperienceItemWorkingCopy, // For "delete" functionality later
    revertExperience,
    markExperiencePersisted,
    // Education state and actions
    education,
    loadEducation,
    revertEducation,
    markEducationPersisted,
    // Skills state and actions
    skills,
    loadSkills,
    revertSkills,
    markSkillsPersisted,
    // SkillsSummary state and actions
    skillsSummary,
    loadSkillsSummary,
    updateSkillsSummaryWorkingCopy, // For TextField
    revertSkillsSummary,
    markSkillsSummaryPersisted,
    // Certifications state and actions
    certifications,
    loadCertifications,
    revertCertifications,
    markCertificationsPersisted,
    // Projects state and actions
    projects,
    loadProjects,
    revertProjects,
    markProjectsPersisted,
    // Publications state and actions
    publications,
    loadPublications,
    revertPublications,
    markPublicationsPersisted,
    // Awards state and actions
    awards,
    loadAwards,
    revertAwards,
    markAwardsPersisted,
    // VolunteerExperience state and actions
    volunteerExperience,
    loadVolunteerExperience,
    revertVolunteerExperience,
    markVolunteerExperiencePersisted,
  } = useProfileStore();

  // Load fetched data into the store once available
  useEffect(() => {
    if (userProfile?.aboutMe) {
      loadAboutMe(userProfile.aboutMe);
    }
    if (userProfile?.experience) {
      loadExperience(userProfile.experience);
    }
    if (userProfile?.education) {
      loadEducation(userProfile.education);
    }
    if (userProfile?.skills) {
      loadSkills(userProfile.skills);
    }
    if (userProfile?.skillsSummary) {
      loadSkillsSummary(userProfile.skillsSummary);
    }
    if (userProfile?.certifications) {
      loadCertifications(userProfile.certifications);
    }
    if (userProfile?.projects) {
      loadProjects(userProfile.projects);
    }
    if (userProfile?.publications) {
      loadPublications(userProfile.publications);
    }
    if (userProfile?.awards) {
      loadAwards(userProfile.awards);
    }
    if (userProfile?.volunteerExperience) {
      loadVolunteerExperience(userProfile.volunteerExperience);
    }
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

  const handleSaveAboutMe = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      const updatedAboutMe = aboutMe.workingCopy as AboutMeData;
      await updateUserProfileSection("aboutMe", updatedAboutMe);
      markAboutMePersisted(updatedAboutMe); // Optimistically update with working copy
      mutateProfile(); // Trigger SWR revalidation
      logger.info("About Me section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save About Me section", err);
      // Potentially update store with error state for this section
      // Example: setAboutMeError(err.message);
    }
  };

  const handleSaveExperience = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      // Assuming experience.workingCopy is the array of ExperienceItem
      // The backend might expect the whole array for a section update
      await updateUserProfileSection("experience", experience.workingCopy);
      markExperiencePersisted(experience.workingCopy as ExperienceItem[]); // Optimistically update
      mutateProfile(); // Trigger SWR revalidation
      logger.info("Experience section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Experience section", err);
      // Potentially update store with error state for this section
      // Example: setExperienceError(err.message);
    }
  };

  const handleSaveEducation = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection("education", education.workingCopy);
      markEducationPersisted(education.workingCopy as EducationItem[]);
      mutateProfile();
      logger.info("Education section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Education section", err);
      // Example: setEducationError(err.message);
    }
  };

  const handleSaveSkills = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection("skills", skills.workingCopy);
      markSkillsPersisted(skills.workingCopy as SkillItem[]);
      mutateProfile();
      logger.info("Skills section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Skills section", err);
    }
  };

  const handleSaveSkillsSummary = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection(
        "skillsSummary",
        skillsSummary.workingCopy
      );
      markSkillsSummaryPersisted(
        skillsSummary.workingCopy as SkillsSummaryData
      );
      mutateProfile();
      logger.info("Skills Summary section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Skills Summary section", err);
    }
  };

  const handleSaveCertifications = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection(
        "certifications",
        certifications.workingCopy
      );
      markCertificationsPersisted(
        certifications.workingCopy as CertificationItem[]
      );
      mutateProfile();
      logger.info("Certifications section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Certifications section", err);
    }
  };

  const handleSaveProjects = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection("projects", projects.workingCopy);
      markProjectsPersisted(projects.workingCopy as ProjectItem[]);
      mutateProfile();
      logger.info("Projects section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Projects section", err);
    }
  };

  const handleSavePublications = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection("publications", publications.workingCopy);
      markPublicationsPersisted(publications.workingCopy as PublicationItem[]);
      mutateProfile();
      logger.info("Publications section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Publications section", err);
    }
  };

  const handleSaveAwards = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection("awards", awards.workingCopy);
      markAwardsPersisted(awards.workingCopy as AwardItem[]);
      mutateProfile();
      logger.info("Awards section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Awards section", err);
    }
  };

  const handleSaveVolunteerExperience = async () => {
    if (!updateUserProfileSection) {
      logger.error(
        "updateUserProfileSection is not available from useApiClient"
      );
      return;
    }
    try {
      await updateUserProfileSection(
        "volunteerExperience",
        volunteerExperience.workingCopy
      );
      markVolunteerExperiencePersisted(
        volunteerExperience.workingCopy as VolunteerExperienceItem[]
      );
      mutateProfile();
      logger.info("Volunteer Experience section saved successfully.");
    } catch (err: unknown) {
      logger.error("Failed to save Volunteer Experience section", err);
    }
  };

  if (isFetchingProfile) {
    return (
      <Box
        sx={{
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          height: "50vh",
        }}
      >
        <CircularProgress />
        <Typography sx={{ ml: 2 }}>Loading profile...</Typography>
      </Box>
    );
  }

  if (fetchError) {
    return (
      <Alert severity="error">
        Error loading profile: {fetchError.message}
      </Alert>
    );
  }

  if (!userProfile) {
    return <Alert severity="info">No profile data found.</Alert>;
  }

  return (
    <Box>
      {/* <AboutMeSection /> */}
      <ExperienceSection />
      {/* <EducationSection /> */}
      {/* <SkillsSummarySection /> */}
      {/* <SkillsSection /> */}
      {/* <CertificationsSection /> */}
      {/* <ProjectsSection /> */}
      {/* <PublicationsSection /> */}
      {/* <AwardsSection /> */}
      {/* <VolunteerExperienceSection /> */}
    </Box>
  );
};
export default ProfileView;
