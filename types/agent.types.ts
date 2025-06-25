import type {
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

// Helper type to make all properties of T optional, and Omit K properties
type OptionalAndOmit<T, K extends keyof T> = Partial<Omit<T, K>>;

// Define the types for agent extraction output
type AgentOutputAboutMeData = Partial<AboutMeData>;
type AgentOutputSkillsSummaryData = Partial<SkillsSummaryData>;

type AgentOutputExperienceItem = OptionalAndOmit<
  ExperienceItem,
  "id" | "display_order"
>;
type AgentOutputEducationItem = OptionalAndOmit<
  EducationItem,
  "id" | "display_order"
>;
type AgentOutputSkillItem = OptionalAndOmit<SkillItem, "id" | "display_order">;
type AgentOutputCertificationItem = OptionalAndOmit<
  CertificationItem,
  "id" | "display_order"
>;
type AgentOutputProjectItem = OptionalAndOmit<
  ProjectItem,
  "id" | "display_order"
>;
type AgentOutputPublicationItem = OptionalAndOmit<
  PublicationItem,
  "id" | "display_order"
>;
type AgentOutputAwardItem = OptionalAndOmit<AwardItem, "id" | "display_order">;
type AgentOutputVolunteerExperienceItem = OptionalAndOmit<
  VolunteerExperienceItem,
  "id" | "display_order"
>;

export interface SuggestionsDto {
  aboutMe?: AgentOutputAboutMeData | null;
  experience?: AgentOutputExperienceItem[] | null;
  education?: AgentOutputEducationItem[] | null;
  skills?: AgentOutputSkillItem[] | null;
  skillsSummary?: AgentOutputSkillsSummaryData | null;
  certifications?: AgentOutputCertificationItem[] | null;
  projects?: AgentOutputProjectItem[] | null;
  publications?: AgentOutputPublicationItem[] | null;
  awards?: AgentOutputAwardItem[] | null;
  volunteerExperience?: AgentOutputVolunteerExperienceItem[] | null;
}

export interface UserProfileDataForImportDto {
  summary: string;
  newItems: SuggestionsDto;
  updatedItems: SuggestionsDto;
}

export interface AgentMessageOutput {
  type: string;
  content: string;
}

export interface AgentResponseDto {
  sessionId: string;
  agentMessages: AgentMessageOutput[];
  status: string;
  suggestionData?: unknown | null; // Keeping it generic for now
  profileImportSuggestions?: UserProfileDataForImportDto;
}
