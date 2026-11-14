/** The footer's language menu while only English is live: nothing to choose, so nothing drawn. */

import { render } from "@testing-library/react";
import LanguageMenu from "../LanguageMenu";

describe("LanguageMenu with one live locale", () => {
  it("renders nothing", () => {
    const { container } = render(<LanguageMenu />);

    expect(container).toBeEmptyDOMElement();
  });
});
