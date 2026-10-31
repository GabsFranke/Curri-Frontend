import { TEMPLATE_INSTRUCTIONS_MAX_LENGTH, templateDesignMessage } from "../templateAgentMessages";

describe("templateDesignMessage", () => {
  it("says every part the user set", () => {
    expect(
      templateDesignMessage({ styles: ["Clean", "Minimal"], instructions: "Keep it to one page", imageCount: 2 })
    ).toBe(
      "Design this template. Styles: Clean, Minimal. Use the 2 attached images as visual references for the layout, colours and typography. Instructions: Keep it to one page"
    );
  });

  it("leaves out the parts that are not set", () => {
    expect(templateDesignMessage({ styles: [], instructions: "  ", imageCount: 0 })).toBe("Design this template.");
    expect(templateDesignMessage({ styles: ["Clean"], instructions: "", imageCount: 0 })).toBe(
      "Design this template. Styles: Clean."
    );
    expect(templateDesignMessage({ styles: [], instructions: " Dark sidebar ", imageCount: 0 })).toBe(
      "Design this template. Instructions: Dark sidebar"
    );
  });

  it("speaks of one image in the singular", () => {
    expect(templateDesignMessage({ styles: [], instructions: "", imageCount: 1 })).toBe(
      "Design this template. Use the attached image as a visual reference for the layout, colours and typography."
    );
  });

  it("cuts instructions at the limit", () => {
    const message = templateDesignMessage({
      styles: [],
      instructions: "a".repeat(TEMPLATE_INSTRUCTIONS_MAX_LENGTH + 50),
      imageCount: 0,
    });
    expect(message).toBe(`Design this template. Instructions: ${"a".repeat(TEMPLATE_INSTRUCTIONS_MAX_LENGTH)}`);
  });
});
