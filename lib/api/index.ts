// Core client and error handling
export { axiosInstance, ApiError, getAuthToken } from "./client";

// Agent and chat APIs
export * from "./agent";

// Billing APIs
export * from "./billing";

// Subscription APIs
export * from "./subscription";

// CV APIs
export * from "./cv";

// Application APIs (the user's job applications, with or without a CV)
export * from "./applications";

// Template APIs
export * from "./templates";

// Version APIs
export * from "./version";

// Model configuration APIs
export * from "./models";

// Testing APIs
export * from "./testing";

// Waitlist APIs
export * from "./waitlist";

// User APIs (consent, data export, account deletion)
export * from "./users";

// Jobs For You APIs (dashboard search, matching, saved items, public board)
export * from "./jobs";
