import {
  create,
  type StateCreator,
  type StoreApi,
  type UseBoundStore,
} from "zustand"; // Added StoreApi, UseBoundStore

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

// Define the overall ProfileStoreState by combining all slice interfaces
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
    VolunteerExperienceSlice {}

// Type for the combined store creator
type ProfileStoreCreator = StateCreator<ProfileStoreState>;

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
  }));
