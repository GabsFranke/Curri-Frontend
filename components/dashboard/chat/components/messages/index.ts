// Legacy message components (to be phased out)
export { default as SystemMessage } from "./SystemMessage";
export { default as ErrorMessage } from "./ErrorMessage";
export { default as LoadingMessage } from "./LoadingMessage";

// New modern message block components
export { default as UserMessage } from "./UserMessage";
export { default as AgentMessage } from "./AgentMessage";
export { default as ToolInteraction } from "./ToolInteraction";
export { default as MessageGroup } from "./MessageGroup";

// Types
export type { ToolInteractionProps } from "./ToolInteraction";
export type { MessageGroupProps } from "./MessageGroup";
