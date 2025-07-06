import { create, type StoreApi, type UseBoundStore } from "zustand";
import { UserProfileDataForImportDto } from "@/types/agent.types";

// Import slice creators and their specific state/action types
import {
  createAboutMeSlice,
  type AboutMeSlice,
} from "./profileSlices/aboutMeSlice";
import {
  createExperienceSlice,
  type ExperienceSlice,
} from "./profileSlices/experienceSlice";
import {
  createEducationSlice,
  type EducationSlice,
} from "./profileSlices/educationSlice";
import {
  createSkillsSlice,
  type SkillsSlice,
} from "./profileSlices/skillsSlice";
import {
  createSkillsSummarySlice,
  type SkillsSummarySlice,
} from "./profileSlices/skillsSummarySlice";
import {
  createCertificationsSlice,
  type CertificationsSlice,
} from "./profileSlices/certificationsSlice";
import {
  createProjectsSlice,
  type ProjectsSlice,
} from "./profileSlices/projectsSlice";
import {
  createPublicationsSlice,
  type PublicationsSlice,
} from "./profileSlices/publicationsSlice";
import {
  createAwardsSlice,
  type AwardsSlice,
} from "./profileSlices/awardsSlice";
import {
  createVolunteerExperienceSlice,
  type VolunteerExperienceSlice,
} from "./profileSlices/volunteerExperienceSlice";

export interface ProfileStoreState
  extends AboutMeSlice,
    ExperienceSlice,
    EducationSlice,
    SkillsSlice,
    SkillsSummarySlice,
    CertificationsSlice,
    ProjectsSlice,
    PublicationsSlice,
    AwardsSlice,
    VolunteerExperienceSlice {
  applyBulkAgentSuggestions: (suggestions: UserProfileDataForImportDto) => void;
}

export const useProfileStore: UseBoundStore<StoreApi<ProfileStoreState>> =
  create<ProfileStoreState>((set, get, api) => ({
    ...createAboutMeSlice(set, get, api),
    ...createExperienceSlice(set, get, api),
    ...createEducationSlice(set, get, api),
    ...createSkillsSlice(set, get, api),
    ...createSkillsSummarySlice(set, get, api),
    ...createCertificationsSlice(set, get, api),
    ...createProjectsSlice(set, get, api),
    ...createPublicationsSlice(set, get, api),
    ...createAwardsSlice(set, get, api),
    ...createVolunteerExperienceSlice(set, get, api),
    applyBulkAgentSuggestions: (suggestions) => {
      const { newItems, updatedItems } = suggestions;

      if (newItems?.aboutMe || updatedItems?.aboutMe) {
        get().applyAboutMeSuggestion(
          (newItems?.aboutMe || updatedItems?.aboutMe)!
        );
      }
      if (newItems?.skillsSummary || updatedItems?.skillsSummary) {
        get().applySkillsSummarySuggestion(
          (newItems?.skillsSummary || updatedItems?.skillsSummary)!
        );
      }

      if (newItems?.experience || updatedItems?.experience) {
        get().applyExperienceImportSuggestions({
          newItems: newItems?.experience?.newItems || [],
          updatedItems: updatedItems?.experience?.updatedItems || [],
        });
      }
      if (newItems?.education || updatedItems?.education) {
        get().applyEducationImportSuggestions({
          newItems: newItems?.education?.newItems || [],
          updatedItems: updatedItems?.education?.updatedItems || [],
        });
      }
      if (newItems?.skills || updatedItems?.skills) {
        get().applySkillsImportSuggestions({
          newItems: newItems?.skills?.newItems || [],
          updatedItems: updatedItems?.skills?.updatedItems || [],
        });
      }
      if (newItems?.certifications || updatedItems?.certifications) {
        get().applyCertificationsImportSuggestions({
          newItems: newItems?.certifications?.newItems || [],
          updatedItems: updatedItems?.certifications?.updatedItems || [],
        });
      }
      if (newItems?.projects || updatedItems?.projects) {
        get().applyProjectsImportSuggestions({
          newItems: newItems?.projects?.newItems || [],
          updatedItems: updatedItems?.projects?.updatedItems || [],
        });
      }
      if (newItems?.publications || updatedItems?.publications) {
        get().applyPublicationsImportSuggestions({
          newItems: newItems?.publications?.newItems || [],
          updatedItems: updatedItems?.publications?.updatedItems || [],
        });
      }
      if (newItems?.awards || updatedItems?.awards) {
        get().applyAwardsImportSuggestions({
          newItems: newItems?.awards?.newItems || [],
          updatedItems: updatedItems?.awards?.updatedItems || [],
        });
      }
      if (newItems?.volunteerExperience || updatedItems?.volunteerExperience) {
        get().applyVolunteerExperienceImportSuggestions({
          newItems: newItems?.volunteerExperience?.newItems || [],
          updatedItems: updatedItems?.volunteerExperience?.updatedItems || [],
        });
      }
    },
  }));
