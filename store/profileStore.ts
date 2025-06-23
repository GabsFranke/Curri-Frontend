import { create, type StoreApi, type UseBoundStore } from "zustand";
import { UserProfileDataForImportDto } from "@/types/agent.types";
import {
  AwardItem,
  CertificationItem,
  EducationItem,
  ExperienceItem,
  ProjectItem,
  PublicationItem,
  SkillItem,
  VolunteerExperienceItem,
} from "./profileSlices/types";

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

      // Handle single-item sections first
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

      // Handle array-based sections
      if (newItems?.experience || updatedItems?.experience) {
        get().applyExperienceImportSuggestions({
          newItems: (newItems?.experience as ExperienceItem[]) || [],
          updatedItems: (updatedItems?.experience as ExperienceItem[]) || [],
        });
      }
      if (newItems?.education || updatedItems?.education) {
        get().applyEducationImportSuggestions({
          newItems: (newItems?.education as EducationItem[]) || [],
          updatedItems: (updatedItems?.education as EducationItem[]) || [],
        });
      }
      if (newItems?.skills || updatedItems?.skills) {
        get().applySkillsImportSuggestions({
          newItems: (newItems?.skills as SkillItem[]) || [],
          updatedItems: (updatedItems?.skills as SkillItem[]) || [],
        });
      }
      if (newItems?.certifications || updatedItems?.certifications) {
        get().applyCertificationsImportSuggestions({
          newItems: (newItems?.certifications as CertificationItem[]) || [],
          updatedItems:
            (updatedItems?.certifications as CertificationItem[]) || [],
        });
      }
      if (newItems?.projects || updatedItems?.projects) {
        get().applyProjectsImportSuggestions({
          newItems: (newItems?.projects as ProjectItem[]) || [],
          updatedItems: (updatedItems?.projects as ProjectItem[]) || [],
        });
      }
      if (newItems?.publications || updatedItems?.publications) {
        get().applyPublicationsImportSuggestions({
          newItems: (newItems?.publications as PublicationItem[]) || [],
          updatedItems: (updatedItems?.publications as PublicationItem[]) || [],
        });
      }
      if (newItems?.awards || updatedItems?.awards) {
        get().applyAwardsImportSuggestions({
          newItems: (newItems?.awards as AwardItem[]) || [],
          updatedItems: (updatedItems?.awards as AwardItem[]) || [],
        });
      }
      if (newItems?.volunteerExperience || updatedItems?.volunteerExperience) {
        get().applyVolunteerExperienceImportSuggestions({
          newItems:
            (newItems?.volunteerExperience as VolunteerExperienceItem[]) || [],
          updatedItems:
            (updatedItems?.volunteerExperience as VolunteerExperienceItem[]) ||
            [],
        });
      }
    },
  }));
