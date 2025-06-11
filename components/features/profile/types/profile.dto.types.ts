import { AboutMeData, AwardItem, CertificationItem, EducationItem, ExperienceItem, ProjectItem, PublicationItem, SkillItem, SkillsSummaryData, VolunteerExperienceItem } from "@/store/profileSlices/types";

// Define a type for the full user profile data fetched from the API
export interface UserProfileDTO {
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
