/**
 * First chat messages of the CV buttons that start the AI (Tailor CV in
 * Jobs For You, Generate CV in the CV Generator panel). The job itself goes
 * in the session's context; the message says what to do with it.
 */

/** Longest instructions for the AI a CV button sends. */
export const CV_INSTRUCTIONS_MAX_LENGTH = 1000;

/** "Tailor my CV for the Senior Engineer role at Acme", or what is known of it. */
export function tailorCvMessage(jobTitle: string, companyName: string): string {
  const title = jobTitle.trim();
  const company = companyName.trim();
  if (title && company) return `Tailor my CV for the ${title} role at ${company}`;
  if (title) return `Tailor my CV for the ${title} role`;
  if (company) return `Tailor my CV for a position at ${company}`;
  return "Tailor my CV for this job opportunity";
}

/** "Generate a CV for the Senior Engineer role at Acme", or what is known of it. */
export function generateCvMessage(jobTitle: string, companyName: string): string {
  const title = jobTitle.trim();
  const company = companyName.trim();
  if (title && company) return `Generate a CV for the ${title} role at ${company}`;
  if (title) return `Generate a CV for the ${title} role`;
  if (company) return `Generate a CV for a position at ${company}`;
  return "Generate a CV tailored for this job opportunity";
}

/** The user wrote instructions for the AI (not only spaces). */
export const hasInstructions = (instructions: string): boolean => instructions.trim() !== "";

/**
 * The message with the user's instructions for the AI after it, on a line
 * of their own ("My instructions: leave out projects"). The CV agents follow
 * them over their own defaults. Blank instructions leave the message as it is.
 */
export function withInstructions(message: string, instructions: string): string {
  if (!hasInstructions(instructions)) return message;
  return `${message}\n\nMy instructions: ${instructions.trim().slice(0, CV_INSTRUCTIONS_MAX_LENGTH)}`;
}
