import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { Tab, Tabs } from "@mui/material";
import SaveOutlinedIcon from "@mui/icons-material/SaveOutlined";
import { LockedButton, LockedIconButton, LockedTab } from "../components/LockedControls";
import { lockedTooltip } from "../components/lockedFeatures";
import { JobsAccessContext, type LockedFeature } from "../context/JobsAccessContext";

const requestAccess = jest.fn();

const renderAsGuest = (ui: React.ReactElement) =>
  render(
    <JobsAccessContext.Provider value={{ guest: true, signedIn: false, requestAccess }}>
      {ui}
    </JobsAccessContext.Provider>
  );

describe("lockedTooltip", () => {
  it.each<[LockedFeature, string]>([
    ["match", "See how well you match. Free with an account."],
    ["score", "Score jobs against your profile. Free with an account."],
    ["autoScore", "Auto-score new jobs against your profile. Free with an account."],
    ["suggest", "Get search ideas that fit your profile. Free with an account."],
    ["tailor", "Tailor your CV to this job. Free with an account."],
    ["chat", "Ask Curri about this job. Free with an account."],
    ["save", "Save jobs for later. Free with an account."],
    ["hide", "Hide jobs you do not want. Free with an account."],
    ["viewed", "Hide jobs you have already seen. Free with an account."],
    ["applied", "Keep track of your applications. Free with an account."],
    ["savedSearches", "Save searches and run them again. Free with an account."],
  ])("names %s and says it is free with an account", (feature, tooltip) => {
    expect(lockedTooltip(feature)).toBe(tooltip);
  });
});

describe("locked controls' tooltips", () => {
  it("LockedButton keeps its name, is described by its tooltip, shows it on hover, and a click still asks", async () => {
    renderAsGuest(
      <LockedButton feature="savedSearches" icon={<SaveOutlinedIcon />}>
        Save search
      </LockedButton>
    );

    const button = screen.getByRole("button", { name: "Save search" });
    expect(button).toHaveAccessibleDescription("Save searches and run them again. Free with an account.");
    fireEvent.mouseOver(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent(
      "Save searches and run them again. Free with an account."
    );
    // The lock stays on the button's icon.
    expect(screen.getByTestId("LockIcon")).toBeInTheDocument();

    fireEvent.click(button);
    expect(requestAccess).toHaveBeenCalledWith("savedSearches");
  });

  it("LockedIconButton is named by its label and described by the feature's tooltip", async () => {
    renderAsGuest(<LockedIconButton feature="save" label="Save job" icon={<SaveOutlinedIcon />} />);

    const button = screen.getByRole("button", { name: "Save job" });
    expect(button).toHaveAccessibleDescription("Save jobs for later. Free with an account.");
    fireEvent.mouseOver(button);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Save jobs for later. Free with an account.");

    fireEvent.click(button);
    expect(requestAccess).toHaveBeenCalledWith("save");
  });

  it("LockedTab shows a lock and its tooltip, and its press reaches the tabs' onChange", async () => {
    const onChange = jest.fn();
    renderAsGuest(
      <Tabs value="all" onChange={(_event, value) => onChange(value)}>
        <Tab value="all" label="All" />
        <LockedTab value="saved" label="Saved" feature="save" />
      </Tabs>
    );

    const tab = screen.getByRole("tab", { name: "Saved" });
    expect(tab).toHaveAttribute("aria-haspopup", "dialog");
    expect(tab).toHaveAccessibleDescription("Save jobs for later. Free with an account.");
    expect(screen.getByTestId("LockIcon")).toBeInTheDocument();
    fireEvent.mouseOver(tab);
    expect(await screen.findByRole("tooltip")).toHaveTextContent("Save jobs for later. Free with an account.");

    fireEvent.click(tab);
    expect(onChange).toHaveBeenCalledWith("saved");
  });
});
