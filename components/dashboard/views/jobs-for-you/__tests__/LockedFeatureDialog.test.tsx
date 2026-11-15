import React from "react";
import { render, screen } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import { logInHref, signUpHref } from "@/lib/jobs/boardUrlState";
import LockedFeatureDialog from "../components/LockedFeatureDialog";

// A visitor reading Spanish: paths gain the locale prefix.
jest.mock("next-intl", () => {
  const actual = jest.requireActual("next-intl");
  const messages = jest.requireActual("../../../../../messages/en").default;
  return {
    ...actual,
    useLocale: () => "es",
    useTranslations: (namespace?: string) => actual.createTranslator({ locale: "en", messages, namespace }),
  };
});
jest.mock("@/i18n/navigation", () => ({
  getPathname: ({ href, locale }: { href: string; locale: string }) => `/${locale}${href}`,
}));

const RETURN_TO = "/dashboard/jobs-for-you?q=react";

const renderDialog = (signedIn: boolean) =>
  render(
    <ThemeProvider theme={createAppTheme()}>
      <LockedFeatureDialog feature="score" returnTo={RETURN_TO} signedIn={signedIn} onClose={jest.fn()} />
    </ThemeProvider>
  );

describe("LockedFeatureDialog in another locale", () => {
  it("sends Auth0 back to the prefixed path", () => {
    renderDialog(false);

    const target = `/es${RETURN_TO}`;
    expect(screen.getByRole("link", { name: "Sign up free" })).toHaveAttribute("href", signUpHref(target, "es"));
    expect(screen.getByRole("link", { name: "Log in" })).toHaveAttribute("href", logInHref(target, "es"));
  });

  it("links a signed-in visitor to the prefixed path", () => {
    renderDialog(true);

    expect(screen.getByRole("link", { name: "Open in Jobs For You" })).toHaveAttribute("href", `/es${RETURN_TO}`);
  });
});
