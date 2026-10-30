import { GLM_SAVING_PERCENT } from "@/lib/pricing";
import { FAQS } from "../content";

const answer = (question: string) => FAQS.find((item) => item.question === question)?.answer ?? "";

describe("pricing FAQS", () => {
  it("says each renewal gives that period's credits and the unused ones expire", () => {
    const text = answer("What about subscription credits?");

    expect(text).toContain("Each renewal gives you the plan's credits for that period");
    expect(text).toContain("have not used by the end of the period expire");
    expect(text).not.toMatch(/carry over/i);
    expect(answer("Do one-time credits expire?")).toMatch(/^No\. Credits you buy once never expire/);
  });

  it("reads the GLM saving from the prices", () => {
    expect(answer("What's the difference between Claude and GLM?")).toContain(`about ${GLM_SAVING_PERCENT}% less per CV`);
  });
});
