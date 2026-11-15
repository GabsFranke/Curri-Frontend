/** The footer's language menu while only English is live: nothing to choose, so nothing drawn. */

import { render } from "@testing-library/react";
import LanguageMenu from "../LanguageMenu";

jest.mock("@auth0/nextjs-auth0", () => ({ useUser: () => ({ user: undefined, isLoading: false }) }));

// One live locale, whatever i18n/routing.ts lists: this file is about the single-language case.
jest.mock("@/i18n/routing", () => ({
  routing: { ...jest.requireActual("@/i18n/routing").routing, locales: ["en"] },
}));

describe("LanguageMenu with one live locale", () => {
  it("renders nothing", () => {
    const { container } = render(<LanguageMenu />);

    expect(container).toBeEmptyDOMElement();
  });
});
