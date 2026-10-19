/**
 * First chat messages of the CV buttons that start the AI (Tailor CV in
 * Jobs For You, Generate CV in the CV Generator panel). The job itself goes
 * in the session's context; the message says what to do with it.
 */

/** Longest instructions for the AI a CV button sends. */
export const CV_INSTRUCTIONS_MAX_LENGTH = 1000;

/** "Tailor my CV for the Senior Engineer role at Acme", or what is known of it. */
export function tailorCvMessage(jobTitle: string, companyName: string): string {
  if (jobTitle && companyName) return `Tailor my CV for the ${jobTitle} role at ${companyName}`;
  if (jobTitle) return `Tailor my CV for the ${jobTitle} role`;
  if (companyName) return `Tailor my CV for a position at ${companyName}`;
  return "Tailor my CV for this job opportunity";
}

/** "Generate a CV for the Senior Engineer role at Acme", or what is known of it. */
export function generateCvMessage(jobTitle: string, companyName: string): string {
  if (jobTitle && companyName) return `Generate a CV for the ${jobTitle} role at ${companyName}`;
  if (jobTitle) return `Generate a CV for the ${jobTitle} role`;
  if (companyName) return `Generate a CV for a position at ${companyName}`;
  return "Generate a CV tailored for this job opportunity";
}

/**
 * The message with the user's instructions for the AI after it, on a line
 * of their own ("My instructions: leave out projects"). The CV agents follow
 * them over their own defaults. Blank instructions leave the message as it is.
 */
export function withInstructions(message: string, instructions: string): string {
  const text = instructions.trim().slice(0, CV_INSTRUCTIONS_MAX_LENGTH);
  return text ? `${message}\n\nMy instructions: ${text}` : message;
}
