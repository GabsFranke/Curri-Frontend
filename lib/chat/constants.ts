/**
 * Shared constants for chat functionality
 */

/**
 * Tool names for specialist messages that should be filtered from the main chat
 * but captured for context gathering display
 */
export const SPECIALIST_MESSAGE_TOOLS = [
  'store_extracted_facts',
  'send_tailored_profile_data',
  'submit_gathered_information',
  'send_job_analysis',
  'send_design_spec',
  'send_tailored_content',
];

export type SpecialistMessageTool = (typeof SPECIALIST_MESSAGE_TOOLS)[number];

/**
 * Type guard to check if a tool name is a specialist message tool
 */
export function isSpecialistMessageTool(toolName: string): toolName is SpecialistMessageTool {
  return SPECIALIST_MESSAGE_TOOLS.includes(toolName);
}
