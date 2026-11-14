import { render } from "@testing-library/react";
import LanguageChoice from "../LanguageChoice";

describe("LanguageChoice with one live locale", () => {
  it("renders nothing", () => {
    const { container } = render(<LanguageChoice />);

    expect(container).toBeEmptyDOMElement();
  });
});
