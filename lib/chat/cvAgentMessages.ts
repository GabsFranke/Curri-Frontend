/**
 * First chat messages of the CV buttons that start the AI (Tailor CV on the
 * New CV page). The job itself goes in the session's context; the message
 * says what to do with it.
 */

import { englishCommon, type CommonTranslator } from "@/lib/englishCommon";

/** Longest instructions for the AI a CV button sends. */
export const CV_INSTRUCTIONS_MAX_LENGTH = 1000;

/** "Tailor my CV for the Senior Engineer role at Acme", or what is known of it. */
export function tailorCvMessage(jobTitle: string, companyName: string, t: CommonTranslator = englishCommon): string {
  const title = jobTitle.trim();
  const company = companyName.trim();
  if (title && company) return t("agentMessages.tailorRoleAtCompany", { title, company });
  if (title) return t("agentMessages.tailorRole", { title });
  if (company) return t("agentMessages.tailorCompany", { company });
  return t("agentMessages.tailorJob");
}

/** The user wrote instructions for the AI (not only spaces). */
export const hasInstructions = (instructions: string): boolean => instructions.trim() !== "";

/**
 * The message with the user's instructions for the AI after it, on a line
 * of their own ("My instructions: leave out projects"). Blank instructions
 * leave the message as it is.
 */
export function withInstructions(message: string, instructions: string, t: CommonTranslator = englishCommon): string {
  if (!hasInstructions(instructions)) return message;
  return `${message}\n\n${t("agentMessages.instructions", { instructions: instructions.trim().slice(0, CV_INSTRUCTIONS_MAX_LENGTH) })}`;
}
