import { createTranslator } from "next-intl";
import en from "@/messages/en";
import { homeFaqs } from "../HomeFaq";
import { GLM_SAVING_PERCENT } from "@/lib/pricing";

const HOME_FAQ = homeFaqs(createTranslator({ locale: "en", messages: en, namespace: "marketing" }));

const answer = (question: string) => HOME_FAQ.find((item) => item.question === question)?.answer ?? "";

describe("HOME_FAQ", () => {
  it("says subscription credits expire at the end of the period and one-time credits never do", () => {
    const text = answer("Do I need a subscription?");

    expect(text).toContain("Credits you buy once never expire");
    expect(text).toContain("the ones you have not used by the end of the period expire");
    expect(text).not.toMatch(/carry over|each time it renews/i);
  });

  it("reads the GLM saving from the prices", () => {
    expect(answer("What's the difference between Claude and GLM?")).toContain(`about ${GLM_SAVING_PERCENT}% less per CV`);
  });

  it("names the three levels, with the GLM saving at Standard", () => {
    const text = answer("What's the difference between Claude and GLM?");

    expect(text).toContain("At the Standard level GLM costs");
    expect(text).toContain("switch between Fast, Standard and Best");
  });
});
