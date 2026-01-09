import { useMemo } from 'react';
import {
  ContextGroup,
  ContextMetadata,
} from '@/types/context-gathering.types';
import { ChatMessage } from '@/components/dashboard/chat/types/chat.types';

/**
 * Hook to build context groups from specialist tool call messages
 */
export function useContextGathering(messages: ChatMessage[]) {
  /**
   * Extract context groups from messages
   */
  const contextGroups = useMemo(() => {
    const specialistMessageTools = [
      'store_extracted_facts',
      'send_tailored_profile_data',
      'submit_gathered_information',
      'send_job_analysis',
      'send_design_spec',
      'send_tailored_content',
    ];
    const groups = new Map<string, ContextGroup>();

    // Find all specialist tool messages - check both TOOL_CALL and TOOL_RESULT
    const specialistMessages = messages.filter((msg) => {
      // Check TOOL_CALL messages
      if (
        msg.role === 'TOOL_CALL' &&
        msg.metadata?.tool_name &&
        specialistMessageTools.includes(msg.metadata.tool_name as string)
      ) {
        return true;
      }
      
      // Check TOOL_RESULT messages
      if (
        msg.role === 'TOOL_RESULT' &&
        msg.metadata?.tool_name &&
        specialistMessageTools.includes(msg.metadata.tool_name as string)
      ) {
        return true;
      }
      
      return false;
    });

    // Build context groups from these messages
    specialistMessages.forEach((msg) => {
      const metadata = msg.metadata;
      
      // Try to get context_metadata from tool_output (for TOOL_RESULT)
      let contextMeta: ContextMetadata | undefined;
      
      if (msg.role === 'TOOL_RESULT' && metadata?.tool_output) {
        try {
          const toolOutput = typeof metadata.tool_output === 'string' 
            ? JSON.parse(metadata.tool_output)
            : metadata.tool_output;
          contextMeta = toolOutput.context_metadata as ContextMetadata;
        } catch (_e) {
          // Failed to parse, skip this message
          return;
        }
      } else if (metadata?.context_metadata) {
        // Direct context_metadata (for TOOL_CALL)
        contextMeta = metadata.context_metadata as ContextMetadata;
      }
      
      if (!contextMeta) return;
      
      // Validate required fields
      if (!contextMeta.category || !contextMeta.agent) return;

      // Group by category only
      const groupKey = contextMeta.category;

      const group = groups.get(groupKey) || {
        category: contextMeta.category,
        agent: contextMeta.agent,
        items: [],
        expanded: false,
      };

      // Add item to group
      group.items.push({
        id: msg.id,
        agent: contextMeta.agent,
        category: contextMeta.category,
        itemLabel: contextMeta.item_label,
        messageType: contextMeta.item_id,
        rawData: contextMeta.raw_data,
        timestamp: new Date(msg.timestamp).getTime(),
      });

      groups.set(groupKey, group);
    });

    return Array.from(groups.values());
  }, [messages]);

  return {
    contextGroups,
  };
}
