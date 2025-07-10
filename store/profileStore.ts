import { create, type StoreApi, type UseBoundStore } from "zustand";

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
import {
  AboutMeData,
  AwardItem,
  CertificationItem,
  EducationItem,
  ExperienceItem,
  ImportSuggestions,
  ProjectItem,
  PublicationItem,
  SkillItem,
  SkillsSummaryData,
  VolunteerExperienceItem,
} from "./profileSlices/types";

export type SuggestionData =
  | Partial<AboutMeData>
  | Partial<SkillsSummaryData>
  | ImportSuggestions<ExperienceItem>
  | ImportSuggestions<EducationItem>
  | ImportSuggestions<SkillItem>
  | ImportSuggestions<CertificationItem>
  | ImportSuggestions<ProjectItem>
  | ImportSuggestions<PublicationItem>
  | ImportSuggestions<AwardItem>
  | ImportSuggestions<VolunteerExperienceItem>;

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
  applyAgentSuggestions: (suggestions: Record<string, SuggestionData>) => void;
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
    applyAgentSuggestions: (suggestions: Record<string, SuggestionData>) => {
      for (const sectionKey in suggestions) {
        if (Object.prototype.hasOwnProperty.call(suggestions, sectionKey)) {
          const suggestionData = suggestions[sectionKey];
          switch (sectionKey) {
            case "aboutMe":
              get().applyAboutMeSuggestion(
                suggestionData as Partial<AboutMeData>
              );
              break;
            case "skillsSummary":
              get().applySkillsSummarySuggestion(
                suggestionData as Partial<SkillsSummaryData>
              );
              break;
            case "experience":
              get().applyExperienceImportSuggestions(
                suggestionData as ImportSuggestions<ExperienceItem>
              );
              break;
            case "education":
              get().applyEducationImportSuggestions(
                suggestionData as ImportSuggestions<EducationItem>
              );
              break;
            case "skills":
              get().applySkillsImportSuggestions(
                suggestionData as ImportSuggestions<SkillItem>
              );
              break;
            case "certifications":
              get().applyCertificationsImportSuggestions(
                suggestionData as ImportSuggestions<CertificationItem>
              );
              break;
            case "projects":
              get().applyProjectsImportSuggestions(
                suggestionData as ImportSuggestions<ProjectItem>
              );
              break;
            case "publications":
              get().applyPublicationsImportSuggestions(
                suggestionData as ImportSuggestions<PublicationItem>
              );
              break;
            case "awards":
              get().applyAwardsImportSuggestions(
                suggestionData as ImportSuggestions<AwardItem>
              );
              break;
            case "volunteerExperience":
              get().applyVolunteerExperienceImportSuggestions(
                suggestionData as ImportSuggestions<VolunteerExperienceItem>
              );
              break;
            default:
              console.warn(`Unknown suggestion section: ${sectionKey}`);
          }
        }
      }
    },
  }));
