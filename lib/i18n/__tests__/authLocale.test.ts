import { authUiLocalesQuery } from "../authLocale";

describe("authUiLocalesQuery", () => {
  it("adds nothing for English, Auth0's default", () => {
    expect(authUiLocalesQuery("en")).toBe("");
  });

  it.each(["es", "fr", "de", "it"])("asks Auth0 for %s", (locale) => {
    expect(authUiLocalesQuery(locale)).toBe(`&ui_locales=${locale}`);
  });

  it("asks Auth0 for Brazilian Portuguese", () => {
    expect(authUiLocalesQuery("pt")).toBe("&ui_locales=pt-BR");
  });
});
