import { create, type StoreApi, type UseBoundStore } from "zustand";
import { useUiStore } from "./uiStore";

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
  updateProfileItem: (payload: Record<string, unknown>) => void;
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
    updateProfileItem: (payload: Record<string, unknown>) => {
      // Type definitions for better type safety
      type OperationType =
        | "ADD_HIGHLIGHT"
        | "UPDATE_HIGHLIGHT"
        | "REMOVE_HIGHLIGHT"
        | "ADD_METADATA_FIELD"
        | "UPDATE_METADATA_FIELD"
        | "REMOVE_METADATA_FIELD";
      type SectionKey =
        | "aboutMe"
        | "experience"
        | "education"
        | "projects"
        | "publications"
        | "awards"
        | "volunteerExperience"
        | "skillsSummary";

      interface SectionConfig {
        requiresItemId: boolean;
        actions: Record<OperationType, (...args: unknown[]) => void>;
      }

      type SectionActionMap = Record<SectionKey, SectionConfig>;

      // Define section action mappings for data-driven operation handling
      const sectionActionMap: SectionActionMap = {
        aboutMe: {
          requiresItemId: false,
          actions: {
            ADD_HIGHLIGHT: get().addAboutMeHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updateAboutMeHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removeAboutMeHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addAboutMeMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get().updateAboutMeMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get().removeAboutMeMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
        experience: {
          requiresItemId: true,
          actions: {
            ADD_HIGHLIGHT: get().addExperienceHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updateExperienceHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removeExperienceHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addExperienceMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get().updateExperienceMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get().removeExperienceMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
        education: {
          requiresItemId: true,
          actions: {
            ADD_HIGHLIGHT: get().addEducationHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updateEducationHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removeEducationHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addEducationMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get().updateEducationMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get().removeEducationMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
        projects: {
          requiresItemId: true,
          actions: {
            ADD_HIGHLIGHT: get().addProjectsHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updateProjectsHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removeProjectsHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addProjectsMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get().updateProjectsMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get().removeProjectsMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
        publications: {
          requiresItemId: true,
          actions: {
            ADD_HIGHLIGHT: get().addPublicationsHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updatePublicationsHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removePublicationsHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addPublicationsMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get().updatePublicationsMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get().removePublicationsMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
        awards: {
          requiresItemId: true,
          actions: {
            ADD_HIGHLIGHT: get().addAwardsHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updateAwardsHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removeAwardsHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addAwardsMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get().updateAwardsMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get().removeAwardsMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
        volunteerExperience: {
          requiresItemId: true,
          actions: {
            ADD_HIGHLIGHT: get().addVolunteerExperienceHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updateVolunteerExperienceHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removeVolunteerExperienceHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addVolunteerExperienceMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get()
              .updateVolunteerExperienceMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get()
              .removeVolunteerExperienceMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
        skillsSummary: {
          requiresItemId: false,
          actions: {
            ADD_HIGHLIGHT: get().addSkillsSummaryHighlight as (
              ...args: unknown[]
            ) => void,
            UPDATE_HIGHLIGHT: get().updateSkillsSummaryHighlight as (
              ...args: unknown[]
            ) => void,
            REMOVE_HIGHLIGHT: get().removeSkillsSummaryHighlight as (
              ...args: unknown[]
            ) => void,
            ADD_METADATA_FIELD: get().addSkillsSummaryMetadataField as (
              ...args: unknown[]
            ) => void,
            UPDATE_METADATA_FIELD: get().updateSkillsSummaryMetadataField as (
              ...args: unknown[]
            ) => void,
            REMOVE_METADATA_FIELD: get().removeSkillsSummaryMetadataField as (
              ...args: unknown[]
            ) => void,
          },
        },
      };

      // Operation validators for type checking
      const operationValidators = {
        ADD_HIGHLIGHT: (data: Record<string, unknown>) =>
          typeof data.highlight === "string",
        UPDATE_HIGHLIGHT: (data: Record<string, unknown>) =>
          typeof data.highlightIndex === "number" &&
          typeof data.newHighlight === "string",
        REMOVE_HIGHLIGHT: (data: Record<string, unknown>) =>
          typeof data.highlightIndex === "number",
        ADD_METADATA_FIELD: (data: Record<string, unknown>) =>
          typeof data.field === "string" && data.value !== undefined,
        UPDATE_METADATA_FIELD: (data: Record<string, unknown>) =>
          typeof data.field === "string" && data.value !== undefined,
        REMOVE_METADATA_FIELD: (data: Record<string, unknown>) =>
          typeof data.field === "string",
      };

      // Helper function to build arguments based on operation type
      const buildActionArguments = (
        operation: string,
        operationData: Record<string, unknown>,
        itemId?: string
      ) => {
        const args: unknown[] = [];

        // Add itemId as first argument if required
        if (itemId) {
          args.push(itemId);
        }

        // Add operation-specific arguments
        switch (operation) {
          case "ADD_HIGHLIGHT":
            args.push(operationData.highlight);
            break;
          case "UPDATE_HIGHLIGHT":
            args.push(operationData.highlightIndex, operationData.newHighlight);
            break;
          case "REMOVE_HIGHLIGHT":
            args.push(operationData.highlightIndex);
            break;
          case "ADD_METADATA_FIELD":
          case "UPDATE_METADATA_FIELD":
            args.push(operationData.field, operationData.value);
            break;
          case "REMOVE_METADATA_FIELD":
            args.push(operationData.field);
            break;
        }

        return args;
      };

      for (const sectionKey in payload) {
        if (Object.prototype.hasOwnProperty.call(payload, sectionKey)) {
          const sectionData = payload[sectionKey] as Record<string, unknown>;
          const { operation, itemId, ...operationData } = sectionData;

          if (typeof operation !== "string") {
            console.warn(
              `Invalid operation data for section ${sectionKey}:`,
              sectionData
            );
            continue;
          }

          try {
            // Type-safe section key checking
            if (!(sectionKey in sectionActionMap)) {
              console.warn(`Unknown section: ${sectionKey}`);
              continue;
            }

            // Get section configuration with type safety
            const sectionConfig = sectionActionMap[sectionKey as SectionKey];

            // Type-safe operation checking
            if (!((operation as OperationType) in sectionConfig.actions)) {
              console.warn(
                `Unknown operation: ${operation} for section: ${sectionKey}`
              );
              continue;
            }

            // Get action function with type safety
            const actionFunction =
              sectionConfig.actions[operation as OperationType];

            // Validate operation data with type safety
            if (!((operation as OperationType) in operationValidators)) {
              console.warn(`No validator for operation: ${operation}`);
              continue;
            }

            const validator = operationValidators[operation as OperationType];
            if (!validator(operationData)) {
              console.warn(
                `Invalid operation data for ${operation} in section ${sectionKey}:`,
                operationData
              );
              continue;
            }

            // Validate itemId requirement
            if (sectionConfig.requiresItemId && typeof itemId !== "string") {
              console.warn(
                `ItemId is required for operation ${operation} in section ${sectionKey}`
              );
              continue;
            }

            // Execute the action
            const actionArgs = buildActionArguments(
              operation,
              operationData,
              sectionConfig.requiresItemId ? (itemId as string) : undefined
            );
            actionFunction(...actionArgs);

            // Update recently updated items
            const updateType = operation.includes("HIGHLIGHT")
              ? "highlight"
              : "metadata";
            const updateItem: {
              sectionKey: string;
              updateType: "highlight" | "metadata";
              itemId?: string;
            } = {
              sectionKey,
              updateType,
            };
            if (sectionConfig.requiresItemId) {
              updateItem.itemId = itemId as string;
            }
            useUiStore.getState().addRecentlyUpdatedItem(updateItem);
          } catch (error) {
            console.error(
              `Error processing ${operation} for section ${sectionKey}:`,
              error
            );
          }
        }
      }
    },
  }));
