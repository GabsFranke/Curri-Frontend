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
import {
  useProfileStore,
  AboutMeData,
  ExperienceItem,
} from "@/store/profileStore";
import ProfileSectionEditor from "@/components/features/profile/ProfileSectionEditor";
import logger from "@/lib/logger";

// Define a type for the full user profile data fetched from the API
interface UserProfileDTO {
  aboutMe: AboutMeData;
  experience: ExperienceItem[];
  // Add other sections like education, skills etc. as they are defined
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
  } = useProfileStore();

  // Load fetched data into the store once available
  useEffect(() => {
    if (userProfile?.aboutMe) {
      loadAboutMe(userProfile.aboutMe);
    }
    // Similarly, load other sections like experience when implemented
    // if (userProfile?.experience) {
    //   loadExperience(userProfile.experience);
    // }
  }, [userProfile, loadAboutMe]);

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
      {/* Placeholder for Work Experience Section Editor */}
      <Paper elevation={2} sx={{ p: { xs: 2, md: 3 }, mb: 3 }}>
        <Typography variant="h6" component="h3" gutterBottom>
          Work Experience
        </Typography>
        <Typography color="text.secondary">
          Work Experience editor will go here.
        </Typography>
      </Paper>
      {/* Placeholder for Education Section Editor */}
      <Paper elevation={2} sx={{ p: { xs: 2, md: 3 }, mb: 3 }}>
        <Typography variant="h6" component="h3" gutterBottom>
          Education
        </Typography>
        <Typography color="text.secondary">
          Education editor will go here.
        </Typography>
      </Paper>
      {/* Placeholder for Skills Section Editor */}
      <Paper elevation={2} sx={{ p: { xs: 2, md: 3 }, mb: 3 }}>
        <Typography variant="h6" component="h3" gutterBottom>
          Skills
        </Typography>
        <Typography color="text.secondary">
          Skills editor will go here.
        </Typography>
      </Paper>
    </Box>
  );
};

export default ProfileView;
