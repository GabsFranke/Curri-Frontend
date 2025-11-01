// Legacy message components (to be phased out)
export { default as ErrorMessage } from "./ErrorMessage";
export { default as LoadingMessage } from "./LoadingMessage";
export { default as LegacySystemMessage } from "./LegacySystemMessage";

// New modern message block components
export { default as UserMessage } from "./UserMessage";
export { default as AgentMessage } from "./AgentMessage";
export { default as ToolInteraction } from "./ToolInteraction";
export { default as MessageGroup } from "./MessageGroup";

// System message components
export { default as SystemMessage } from "./SystemMessage";
export { default as SummaryMessage } from "./SummaryMessage";
export { default as ActiveContextMessage } from "./ActiveContextMessage";

// Types
export type { ToolInteractionProps } from "./ToolInteraction";
export type { MessageGroupProps } from "./MessageGroup";
export type { SystemMessageProps } from "./SystemMessage";
export type { SummaryMessageProps } from "./SummaryMessage";
export type {
  ActiveContextMessageProps,
  ActiveContextData,
} from "./ActiveContextMessage";
