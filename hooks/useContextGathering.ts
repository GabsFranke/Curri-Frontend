import { useState, useEffect, useRef } from 'react';
import {
  ContextGroup,
  ContextMetadata,
} from '@/types/context-gathering.types';
import { ChatMessage } from '@/components/dashboard/chat/types/chat.types';
import { isSpecialistMessageTool } from '@/lib/chat/constants';

/**
 * Hook to build context groups from specialist tool call messages
 */
export function useContextGathering(messages: ChatMessage[]) {
  const [contextGroups, setContextGroups] = useState<ContextGroup[]>([]);
  const lastProcessedIndexRef = useRef(0);
  const groupsMapRef = useRef(new Map<string, ContextGroup>());

  useEffect(() => {
    // Process only new messages since last update
    const newMessages = messages.slice(lastProcessedIndexRef.current);

    let hasChanges = false;

    newMessages.forEach((msg) => {
      // Check if this is a specialist tool message
      const isSpecialistTool =
        msg.metadata?.tool_name &&
        typeof msg.metadata.tool_name === 'string' &&
        isSpecialistMessageTool(msg.metadata.tool_name);

      if (!(msg.role === 'TOOL_CALL' || msg.role === 'TOOL_RESULT') || !isSpecialistTool) {
        return;
      }

      const metadata = msg.metadata;

      // Get context_metadata directly from message metadata
      let contextMeta: ContextMetadata | undefined;

      if (metadata?.context_metadata) {
        contextMeta = metadata.context_metadata as ContextMetadata;
      }

      if (!contextMeta) return;

      // Validate required fields
      if (!contextMeta.category || !contextMeta.agent) return;

      // Group by category only
      const groupKey = contextMeta.category;

      const group = groupsMapRef.current.get(groupKey) || {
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

      groupsMapRef.current.set(groupKey, group);
      hasChanges = true;
    });

    // Update state only if there were changes
    if (hasChanges) {
      setContextGroups(Array.from(groupsMapRef.current.values()));
    }

    lastProcessedIndexRef.current = messages.length;
  }, [messages]);

  return {
    contextGroups,
  };
}
