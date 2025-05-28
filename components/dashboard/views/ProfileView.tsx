"use client";

import React, { useEffect } from "react";
import Typography from "@mui/material/Typography";
import Paper from "@mui/material/Paper";
import Box from "@mui/material/Box";
import TextField from "@mui/material/TextField";
import CircularProgress from "@mui/material/CircularProgress";
import Alert from "@mui/material/Alert";
import useSWR from "swr";
import { useApiClient } from "@/hooks/useApiClient"; // Corrected import
import { useUser } from "@auth0/nextjs-auth0"; // For checking user authentication status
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
import ProfileSectionEditor from "@/components/features/profile/ProfileSectionEditor";
import logger from "@/lib/logger";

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
    loadCertifications, // Added to dependency array
    loadProjects, // Added to dependency array
    loadPublications, // Added to dependency array
    loadAwards, // Added to dependency array
    loadVolunteerExperience, // Added to dependency array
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
    <Box sx={{ p: { xs: 1, md: 2 } }}>
      {" "}
      {/* Reduced padding for the overall view if sections have their own */}
      <Typography variant="h4" component="h1" gutterBottom sx={{ mb: 3 }}>
        My Profile
      </Typography>
      <ProfileSectionEditor
        sectionTitle="About Me"
        sectionName="aboutMe"
        onSave={handleSaveAboutMe}
        onCancel={revertAboutMe}
        isDirty={aboutMe.isDirty}
      >
        <TextField
          label="Tell us about yourself..."
          multiline
          rows={5}
          fullWidth
          variant="outlined"
          value={(aboutMe.workingCopy as AboutMeData)?.description || ""}
          onChange={(e) =>
            updateAboutMeWorkingCopy({ description: e.target.value })
          }
          disabled={aboutMe.isLoading}
        />
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Work Experience"
        sectionName="experience" // This should match a key in UserProfileDTO and store
        onSave={handleSaveExperience}
        onCancel={revertExperience}
        isDirty={experience.isDirty}
        // isLoading={experience.isLoading} // Add if you have section-specific loading
      >
        {/* Basic display for now; a real editor would map over experience.workingCopy */}
        {(experience.workingCopy as ExperienceItem[])?.map((item) => (
          <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
            <Typography variant="subtitle1">
              {item.jobTitle} at {item.companyName}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {item.description}
            </Typography>
          </Paper>
        ))}
        {!(experience.workingCopy as ExperienceItem[])?.length && (
          <Typography color="text.secondary">
            No experience items yet. Add your work experience.
          </Typography>
        )}
        {/* Add button and forms for ExperienceItem would go here */}
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Education"
        sectionName="education"
        onSave={handleSaveEducation}
        onCancel={revertEducation}
        isDirty={education.isDirty}
        // isLoading={education.isLoading} // Add if you have section-specific loading
      >
        {(education.workingCopy as EducationItem[])?.map((item) => (
          <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
            <Typography variant="subtitle1">
              {item.degree_name} at {item.institution_name}
            </Typography>
            <Typography variant="body2" color="text.secondary">
              {item.description}
            </Typography>
          </Paper>
        ))}
        {!(education.workingCopy as EducationItem[])?.length && (
          <Typography color="text.secondary">
            No education items yet. Add your education history.
          </Typography>
        )}
        {/* Add button and forms for EducationItem would go here */}
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Skills Summary"
        sectionName="skillsSummary"
        onSave={handleSaveSkillsSummary}
        onCancel={revertSkillsSummary}
        isDirty={skillsSummary.isDirty}
        // isLoading={skillsSummary.isLoading}
      >
        <TextField
          label="Summarize your key skills..."
          multiline
          rows={3}
          fullWidth
          variant="outlined"
          value={
            (skillsSummary.workingCopy as SkillsSummaryData)?.description || ""
          }
          onChange={(e) =>
            updateSkillsSummaryWorkingCopy({ description: e.target.value })
          }
          // disabled={skillsSummary.isLoading}
        />
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Skills"
        sectionName="skills"
        onSave={handleSaveSkills}
        onCancel={revertSkills}
        isDirty={skills.isDirty}
        // isLoading={skills.isLoading}
      >
        {(skills.workingCopy as SkillItem[])?.map((item) => (
          <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
            <Typography variant="subtitle1">{item.skillName}</Typography>
            {item.category && (
              <Typography variant="body2">Category: {item.category}</Typography>
            )}
            {item.proficiency && (
              <Typography variant="body2">
                Proficiency: {item.proficiency}
              </Typography>
            )}
          </Paper>
        ))}
        {!(skills.workingCopy as SkillItem[])?.length && (
          <Typography color="text.secondary">
            No skills listed yet. Add your skills.
          </Typography>
        )}
        {/* Add button and forms for SkillItem would go here */}
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Certifications"
        sectionName="certifications"
        onSave={handleSaveCertifications}
        onCancel={revertCertifications}
        isDirty={certifications.isDirty}
      >
        {(certifications.workingCopy as CertificationItem[])?.map((item) => (
          <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
            <Typography variant="subtitle1">{item.name}</Typography>
            <Typography variant="body2" color="text.secondary">
              Issued by: {item.issuingOrganization}
            </Typography>
            {item.issueDate && (
              <Typography variant="caption" display="block">
                Issued: {new Date(item.issueDate).toLocaleDateString()}
              </Typography>
            )}
          </Paper>
        ))}
        {!(certifications.workingCopy as CertificationItem[])?.length && (
          <Typography color="text.secondary">
            No certifications listed.
          </Typography>
        )}
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Projects"
        sectionName="projects"
        onSave={handleSaveProjects}
        onCancel={revertProjects}
        isDirty={projects.isDirty}
      >
        {(projects.workingCopy as ProjectItem[])?.map((item) => (
          <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
            <Typography variant="subtitle1">{item.projectName}</Typography>
            {item.role && (
              <Typography variant="body2">Role: {item.role}</Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {item.description}
            </Typography>
          </Paper>
        ))}
        {!(projects.workingCopy as ProjectItem[])?.length && (
          <Typography color="text.secondary">No projects listed.</Typography>
        )}
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Publications"
        sectionName="publications"
        onSave={handleSavePublications}
        onCancel={revertPublications}
        isDirty={publications.isDirty}
      >
        {(publications.workingCopy as PublicationItem[])?.map((item) => (
          <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
            <Typography variant="subtitle1">{item.title}</Typography>
            {item.publisher && (
              <Typography variant="body2">
                Publisher: {item.publisher}
              </Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {item.description}
            </Typography>
          </Paper>
        ))}
        {!(publications.workingCopy as PublicationItem[])?.length && (
          <Typography color="text.secondary">
            No publications listed.
          </Typography>
        )}
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Awards"
        sectionName="awards"
        onSave={handleSaveAwards}
        onCancel={revertAwards}
        isDirty={awards.isDirty}
      >
        {(awards.workingCopy as AwardItem[])?.map((item) => (
          <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
            <Typography variant="subtitle1">{item.title}</Typography>
            {item.awarder && (
              <Typography variant="body2">Awarder: {item.awarder}</Typography>
            )}
            <Typography variant="body2" color="text.secondary">
              {item.description}
            </Typography>
          </Paper>
        ))}
        {!(awards.workingCopy as AwardItem[])?.length && (
          <Typography color="text.secondary">No awards listed.</Typography>
        )}
      </ProfileSectionEditor>
      <ProfileSectionEditor
        sectionTitle="Volunteer Experience"
        sectionName="volunteerExperience"
        onSave={handleSaveVolunteerExperience}
        onCancel={revertVolunteerExperience}
        isDirty={volunteerExperience.isDirty}
      >
        {(volunteerExperience.workingCopy as VolunteerExperienceItem[])?.map(
          (item) => (
            <Paper key={item.id} sx={{ p: 2, mb: 1 }}>
              <Typography variant="subtitle1">
                {item.role} at {item.organization}
              </Typography>
              {item.cause && (
                <Typography variant="body2">Cause: {item.cause}</Typography>
              )}
              <Typography variant="body2" color="text.secondary">
                {item.description}
              </Typography>
            </Paper>
          )
        )}
        {!(volunteerExperience.workingCopy as VolunteerExperienceItem[])
          ?.length && (
          <Typography color="text.secondary">
            No volunteer experiences listed.
          </Typography>
        )}
      </ProfileSectionEditor>
    </Box>
  );
};
export default ProfileView;
