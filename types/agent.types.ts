import {
  AboutMeData,
  ExperienceItem,
  EducationItem,
  SkillItem,
  CertificationItem,
  ProjectItem,
  PublicationItem,
  AwardItem,
  VolunteerExperienceItem,
  SkillsSummaryData,
} from "@/store/profileSlices/types";
import { UiAction } from "@/lib/apiClient";

export interface ImportSuggestions<T> {
  newItems: T[];
  updatedItems: T[];
}

export type ProfileUpdatePayload = {
  aboutMe?: AboutMeData;
  skillsSummary?: SkillsSummaryData;
  experience?: ImportSuggestions<ExperienceItem>;
  education?: ImportSuggestions<EducationItem>;
  skills?: ImportSuggestions<SkillItem>;
  certifications?: ImportSuggestions<CertificationItem>;
  projects?: ImportSuggestions<ProjectItem>;
  publications?: ImportSuggestions<PublicationItem>;
  awards?: ImportSuggestions<AwardItem>;
  volunteerExperience?: ImportSuggestions<VolunteerExperienceItem>;
};

export interface UserProfileDataForImportDto {
  newItems?: Partial<ProfileUpdatePayload>;
  updatedItems?: Partial<ProfileUpdatePayload>;
}

export interface UpdateStateAction extends Omit<UiAction, "payload"> {
  type: "UPDATE_STATE";
  payload: ProfileUpdatePayload;
}
