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
      const {
        aboutMe,
        experience,
        education,
        skills,
        skillsSummary,
        certifications,
        projects,
        publications,
        awards,
        volunteerExperience,
      } = suggestions;

      if (aboutMe && aboutMe.description) {
        get().applyAboutMeSuggestion(aboutMe);
      }
      if (experience && experience.length > 0) {
        get().applyExperienceSuggestion(experience as ExperienceItem[]);
      }
      if (education && education.length > 0) {
        get().applyEducationSuggestion(education as EducationItem[]);
      }
      if (skills && skills.length > 0) {
        get().applySkillsSuggestion(skills as SkillItem[]);
      }
      if (skillsSummary && skillsSummary.description) {
        get().applySkillsSummarySuggestion(skillsSummary);
      }
      if (certifications && certifications.length > 0) {
        get().applyCertificationsSuggestion(
          certifications as CertificationItem[]
        );
      }
      if (projects && projects.length > 0) {
        get().applyProjectsSuggestion(projects as ProjectItem[]);
      }
      if (publications && publications.length > 0) {
        get().applyPublicationsSuggestion(publications as PublicationItem[]);
      }
      if (awards && awards.length > 0) {
        get().applyAwardsSuggestion(awards as AwardItem[]);
      }
      if (volunteerExperience && volunteerExperience.length > 0) {
        get().applyVolunteerExperienceSuggestion(
          volunteerExperience as VolunteerExperienceItem[]
        );
      }
    },
  }));
