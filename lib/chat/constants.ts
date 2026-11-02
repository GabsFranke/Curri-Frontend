/**
 * Shared constants for chat functionality
 */

/**
 * Tool names from the old multi-agent chat (routing steps and the specialists'
 * messages). Saved chats from before the single agent still hold their rows;
 * they stay out of the chat.
 */
export const LEGACY_ORCHESTRATION_TOOLS = [
  'route_to',
  'store_extracted_facts',
  'send_tailored_profile_data',
  'submit_gathered_information',
  'send_job_analysis',
  'send_design_spec',
  'send_tailored_content',
];

/** Whether a tool name is one of the old orchestration tools. */
export function isLegacyOrchestrationTool(toolName: string): boolean {
  return LEGACY_ORCHESTRATION_TOOLS.includes(toolName);
}
