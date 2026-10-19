import {
  CV_INSTRUCTIONS_MAX_LENGTH,
  generateCvMessage,
  hasInstructions,
  tailorCvMessage,
  withInstructions,
} from "../cvAgentMessages";

describe("cvAgentMessages", () => {
  it.each([
    ["Engineer", "Acme", "Tailor my CV for the Engineer role at Acme"],
    ["Engineer", "", "Tailor my CV for the Engineer role"],
    ["", "Acme", "Tailor my CV for a position at Acme"],
    ["", "", "Tailor my CV for this job opportunity"],
  ])("tailorCvMessage(%p, %p) says what is known of the job", (title, company, expected) => {
    expect(tailorCvMessage(title, company)).toBe(expected);
  });

  it.each([
    ["Engineer", "Acme", "Generate a CV for the Engineer role at Acme"],
    ["Engineer", "", "Generate a CV for the Engineer role"],
    ["", "Acme", "Generate a CV for a position at Acme"],
    ["", "", "Generate a CV tailored for this job opportunity"],
  ])("generateCvMessage(%p, %p) says what is known of the job", (title, company, expected) => {
    expect(generateCvMessage(title, company)).toBe(expected);
  });

  it("reads a title or company of only spaces as unknown", () => {
    expect(generateCvMessage("  ", " Acme ")).toBe("Generate a CV for a position at Acme");
    expect(tailorCvMessage(" Engineer ", "   ")).toBe("Tailor my CV for the Engineer role");
  });

  it.each([
    ["dont add projects", true],
    ["  x  ", true],
    ["", false],
    ["  \n\t ", false],
  ])("hasInstructions(%p) is %p", (instructions, expected) => {
    expect(hasInstructions(instructions)).toBe(expected);
  });

  it("puts the instructions on their own line after the message, trimmed", () => {
    expect(withInstructions("Tailor my CV", "  dont add projects\nkeep it short  ")).toBe(
      "Tailor my CV\n\nMy instructions: dont add projects\nkeep it short"
    );
  });

  it.each(["", "   ", "\n\t"])("leaves the message as it is for blank instructions (%p)", (instructions) => {
    expect(withInstructions("Tailor my CV", instructions)).toBe("Tailor my CV");
  });

  it("cuts instructions at the limit", () => {
    const message = withInstructions("Tailor my CV", "a".repeat(CV_INSTRUCTIONS_MAX_LENGTH + 50));
    expect(message).toBe(`Tailor my CV\n\nMy instructions: ${"a".repeat(CV_INSTRUCTIONS_MAX_LENGTH)}`);
  });
});
