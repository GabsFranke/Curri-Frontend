import { render } from "@testing-library/react";
import LanguageChoice from "../LanguageChoice";

// One live locale, whatever i18n/routing.ts lists: this file is about the single-language case.
jest.mock("@/i18n/routing", () => ({
  routing: { ...jest.requireActual("@/i18n/routing").routing, locales: ["en"] },
}));

describe("LanguageChoice with one live locale", () => {
  it("renders nothing", () => {
    const { container } = render(<LanguageChoice />);

    expect(container).toBeEmptyDOMElement();
  });
});
