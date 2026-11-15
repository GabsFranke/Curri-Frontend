import { createTranslator } from "next-intl";
import en from "@/messages/en";
import { GLM_SAVING_PERCENT } from "@/lib/pricing";
import { included, pricingFaqs } from "../content";

const t = createTranslator({ locale: "en", messages: en, namespace: "marketing" });
const FAQS = pricingFaqs(t);
const INCLUDED = included(t);

const answer = (question: string) => FAQS.find((item) => item.question === question)?.answer ?? "";

describe("pricing FAQS", () => {
  it("says each renewal gives that period's credits and the unused ones expire", () => {
    const text = answer("What about subscription credits?");

    expect(text).toContain("Each renewal gives you the plan's credits for that period");
    expect(text).toContain("have not used by the end of the period expire");
    expect(text).not.toMatch(/carry over/i);
    expect(answer("Do one-time credits expire?")).toMatch(/^No\. Credits you buy once never expire/);
  });

  it("names the three levels, and says the prices on the page are Standard's", () => {
    expect(INCLUDED[0]).toBe("Three AI levels: Fast, Standard and Best");
    const text = answer("Can I switch between AI models?");

    expect(text).toContain("Pick Fast, Standard or Best");
    expect(text).toContain("The prices on this page are for Standard");
  });

  it("reads the GLM saving from the prices", () => {
    expect(answer("What's the difference between Claude and GLM?")).toContain(`about ${GLM_SAVING_PERCENT}% less per CV`);
  });
});
