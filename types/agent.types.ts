/**
 * Agent metadata from backend
 */
export interface AgentMetadata {
  id: string;
  name: string;
  description: string;
  tier: 'supervisor' | 'coordinator' | 'specialist';
  domain?: 'application' | 'profile' | 'design';
  icon?: string;
}

/**
 * Grouped agents for UI display
 */
export interface GroupedAgents {
  supervisor: AgentMetadata[];
  coordinators: AgentMetadata[];
  specialists: {
    application: AgentMetadata[];
    profile: AgentMetadata[];
    design: AgentMetadata[];
  };
}
