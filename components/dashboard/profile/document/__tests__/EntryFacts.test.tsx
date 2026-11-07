import React from "react";
import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { ThemeProvider } from "@mui/material/styles";
import { createAppTheme } from "@/styles/theme";
import EntryFacts, { factValue, typedValue, type EntryFactsProps } from "../EntryFacts";

const OWNER = "Developer, Vertex Studio";
const n = (text: string) => `${text} in ${OWNER}`;
const esc = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const FACTS = {
  experience_areas: ["AI platforms", "Agents"],
  user_scale: "thousands",
  team_size: 3,
  level: { cefr: "C1" },
};

const renderFacts = (props: Partial<EntryFactsProps> = {}) => {
  const onChange = jest.fn().mockResolvedValue(true);
  const onInvalid = jest.fn().mockResolvedValue(false);
  const view = render(
    <ThemeProvider theme={createAppTheme()}>
      <EntryFacts facts={FACTS} onChange={onChange} onInvalid={onInvalid} owner={OWNER} canAdd {...props} />
    </ThemeProvider>
  );
  return { onChange, onInvalid, ...view };
};

const rowOf = (name: string) => screen.getAllByRole("row").find((row) => within(row).queryByRole("rowheader", { name }))!;
const actions = (row: HTMLElement) =>
  within(row)
    .getAllByRole("button")
    .map((button) => button.getAttribute("aria-label"));
const labels = () => screen.getAllByRole("rowheader").map((cell) => cell.textContent);
const lastFacts = (onChange: jest.Mock) => onChange.mock.calls.at(-1)?.[0] as Record<string, unknown>;

const type = (name: string, text: string) => {
  const input = screen.getByRole("textbox", { name });
  fireEvent.change(input, { target: { value: text } });
  fireEvent.keyDown(input, { key: "Enter" });
};

const edit = (name: string, text: string) => {
  fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${esc(name)}: `) }));
  type(name, text);
};

const addChip = (label: string, text: string) => {
  fireEvent.click(screen.getByRole("button", { name: `Add to ${n(label)}` }));
  type(`New value for ${n(label)}`, text);
};

describe("EntryFacts", () => {
  it("shows every fact as one row of a table: the label in plain words, the values as chips", () => {
    renderFacts();

    const table = screen.getByRole("table", { name: "Facts" });
    expect(labels()).toEqual(["Experience areas", "User scale", "Team size", "Level"]);
    expect(within(screen.getByRole("list", { name: n("Experience areas") })).getAllByRole("listitem").map((item) => item.textContent)).toEqual([
      "AI platforms",
      "Agents",
      "+ add",
    ]);
    // A single value is one chip.
    expect(within(table).getByRole("list", { name: n("Team size") })).toHaveTextContent("3");
  });

  it("adds a chip to a list and removes one", async () => {
    const { onChange } = renderFacts();

    addChip("Experience areas", "Robotics");
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(lastFacts(onChange).experience_areas).toEqual(["AI platforms", "Agents", "Robotics"]);

    fireEvent.click(screen.getByRole("button", { name: `Remove AI platforms from ${n("Experience areas")}` }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(lastFacts(onChange)).toEqual({ ...FACTS, experience_areas: ["Agents"] });
  });

  it("keeps a single value's type when it is edited, and turns it into a list with a second chip", async () => {
    const { onChange } = renderFacts();

    edit(`Value 1 for ${n("Team size")}`, "5");
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(lastFacts(onChange).team_size).toBe(5);

    addChip("User scale", "millions");
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(lastFacts(onChange).user_scale).toEqual(["thousands", "millions"]);
  });

  it("drops the row with its last chip and moves focus to the next row", async () => {
    const { onChange, rerender, onInvalid } = renderFacts();

    fireEvent.click(screen.getByRole("button", { name: `Remove thousands from ${n("User scale")}` }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    const next = lastFacts(onChange);
    expect(next).not.toHaveProperty("user_scale");
    expect(next).toMatchObject({ experience_areas: FACTS.experience_areas, team_size: 3 });

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <EntryFacts facts={next} onChange={onChange} onInvalid={onInvalid} owner={OWNER} canAdd />
      </ThemeProvider>
    );
    expect(screen.getByRole("button", { name: `Remove Team size from ${OWNER}` })).toHaveFocus();
  });

  it("shows a value of another shape as a read-only row, keeps it as stored, and removes it with its x", async () => {
    const { onChange } = renderFacts();

    const level = screen.getAllByRole("row").find((row) => within(row).queryByRole("rowheader", { name: "Level" }));
    expect(level).toHaveTextContent("Cefr");
    expect(level).toHaveTextContent("C1");
    expect(level!.textContent).not.toContain("{");
    expect(actions(level!)).toEqual([`Remove Level from ${OWNER}`]);

    fireEvent.click(screen.getByRole("button", { name: `Remove Team size from ${OWNER}` }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(lastFacts(onChange).level).toBe(FACTS.level);

    fireEvent.click(screen.getByRole("button", { name: `Remove Level from ${OWNER}` }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(2));
    expect(lastFacts(onChange)).not.toHaveProperty("level");
  });

  it("keeps short nested values open as chips beside their paths, in plain words, with only the remove button to act on", () => {
    renderFacts({
      facts: {
        database: { orm: "Prisma 6", migrations: 39, schemas: { user_content: ["ChatHistory", "Todo"] } },
        languages: [{ English: "C2 Proficient" }],
        empty: {},
        flags: { active: true },
      },
    });

    for (const name of ["Database", "Languages", "Empty", "Flags"]) {
      const row = rowOf(name);
      expect(row.textContent).not.toMatch(/[{}"]/);
      expect(actions(row)).toEqual([`Remove ${name} from ${OWNER}`]);
      expect(row.querySelector("[aria-expanded]")).toBeNull();
    }

    const database = rowOf("Database");
    for (const text of ["Orm", "Prisma 6", "Migrations", "39", "Schemas · User content"]) {
      expect(within(database).getByText(text)).toBeInTheDocument();
    }
    const schemas = within(database).getByRole("list", { name: `Schemas · User content in ${n("Database")}` });
    expect(within(schemas).getAllByRole("listitem").map((item) => item.textContent)).toEqual(["ChatHistory", "Todo"]);

    const languages = rowOf("Languages");
    expect(within(languages).getByText("English")).toBeInTheDocument();
    expect(within(languages).getByText("C2 Proficient")).toBeInTheDocument();
    expect(within(rowOf("Empty")).getAllByRole("cell")[0]).toHaveTextContent(/^Empty$/);
    const flags = rowOf("Flags");
    expect(within(flags).getByText("Active")).toBeInTheDocument();
    expect(within(flags).getByText("Yes")).toBeInTheDocument();
  });

  it("starts a nested value of more than four values as one line that opens and closes, and keeps it as stored", async () => {
    const big = { a: "1", b: "2", c: "3", d: "4", e: { f: "5" } };
    const { onChange } = renderFacts({ facts: { big, other: "x" } });

    const row = rowOf("Big");
    expect(row).toHaveTextContent("A, B, C, D, E");
    const toggle = within(row).getByRole("button", { name: n("Big") });
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByText("5")).not.toBeInTheDocument();
    expect(within(row).getByRole("button", { name: `Remove Big from ${OWNER}` })).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(await screen.findByText("E · F")).toBeInTheDocument();
    expect(screen.getByText("5")).toBeInTheDocument();

    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute("aria-expanded", "false");
    await waitFor(() => expect(screen.queryByText("5")).not.toBeInTheDocument());

    fireEvent.click(screen.getByRole("button", { name: `Remove Other from ${OWNER}` }));
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(lastFacts(onChange)).toEqual({ big });
    expect(lastFacts(onChange).big).toBe(big);
  });

  it("keeps exactly four nested values open, with no toggle", () => {
    renderFacts({ facts: { four: { a: "1", b: "2", c: "3", d: { e: "4" } } } });

    const row = rowOf("Four");
    expect(row.querySelector("[aria-expanded]")).toBeNull();
    expect(within(row).getByText("D · E")).toBeInTheDocument();
    expect(within(row).getByText("4")).toBeInTheDocument();
  });

  it("moves no focus after a removal that fails, even once the facts change later", async () => {
    const { onChange, onInvalid, rerender } = renderFacts();
    onChange.mockResolvedValueOnce(false);

    const remove = screen.getByRole("button", { name: `Remove User scale from ${OWNER}` });
    fireEvent.click(remove);
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    await Promise.resolve();
    const title = document.createElement("button");
    document.body.appendChild(title);
    title.focus();

    rerender(
      <ThemeProvider theme={createAppTheme()}>
        <EntryFacts facts={{ ...FACTS, team_size: 4 }} onChange={onChange} onInvalid={onInvalid} owner={OWNER} canAdd />
      </ThemeProvider>
    );
    expect(title).toHaveFocus();
    title.remove();
  });

  it("shows a yes/no as Yes or No and edits it back to a yes/no", async () => {
    const { onChange } = renderFacts({ facts: { open_to_relocation: true } });

    expect(screen.getByRole("list", { name: n("Open to relocation") })).toHaveTextContent(/^Yes\+ add$/);
    edit(`Value 1 for ${n("Open to relocation")}`, "no");
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(lastFacts(onChange).open_to_relocation).toBe(false);
  });

  it.each(["Evidence", "evidence"])("refuses a row called %s, by rename or by add", async (label) => {
    const { onChange, onInvalid } = renderFacts();

    edit(n("User scale label"), label);
    await waitFor(() => expect(onInvalid).toHaveBeenCalledWith("A row can't be called Evidence."));
    fireEvent.keyDown(screen.getByRole("textbox", { name: n("User scale label") }), { key: "Escape" });

    fireEvent.click(screen.getByRole("button", { name: n("Add a row to the facts") }));
    type(n("New row label"), label);
    type(n("First value of Evidence"), "A talk");
    await waitFor(() => expect(onInvalid).toHaveBeenCalledTimes(2));
    expect(onInvalid).toHaveBeenLastCalledWith("A row can't be called Evidence.");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("refuses a row called Details where details are reserved (About)", async () => {
    const { onChange, onInvalid } = renderFacts({ reserved: ["evidence", "details"] });

    edit(n("User scale label"), "details");
    await waitFor(() => expect(onInvalid).toHaveBeenCalledWith("A row can't be called Details."));
    expect(onChange).not.toHaveBeenCalled();
  });

  it("adds a row: the label first, then the first value as a single value", async () => {
    const { onChange } = renderFacts();

    fireEvent.click(screen.getByRole("button", { name: n("Add a row to the facts") }));
    type(n("New row label"), "Notice period");
    expect(onChange).not.toHaveBeenCalled();
    type(n("First value of Notice period"), "30 days");

    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(lastFacts(onChange)).toEqual({ ...FACTS, "Notice period": "30 days" });
    // Back to the add button.
    await waitFor(() => expect(screen.getByRole("button", { name: n("Add a row to the facts") })).toHaveFocus());
  });

  it("adds a new row's value to the row that already has its label instead of repeating it", async () => {
    const { onChange } = renderFacts();

    fireEvent.click(screen.getByRole("button", { name: n("Add a row to the facts") }));
    type(n("New row label"), "Experience Areas");
    type(n("First value of Experience Areas"), "Robotics");

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(Object.keys(lastFacts(onChange))).toEqual(Object.keys(FACTS));
    expect(lastFacts(onChange).experience_areas).toEqual(["AI platforms", "Agents", "Robotics"]);
  });

  it("renames a row in place with the label as typed, and refuses a blank label or another row's", async () => {
    const { onChange, onInvalid } = renderFacts();

    edit(n("User scale label"), "Audience");
    await waitFor(() => expect(onChange).toHaveBeenCalledTimes(1));
    expect(Object.entries(lastFacts(onChange))).toEqual([
      ["experience_areas", FACTS.experience_areas],
      ["Audience", "thousands"],
      ["team_size", 3],
      ["level", FACTS.level],
    ]);

    edit(n("Team size label"), " ");
    expect(onInvalid).toHaveBeenLastCalledWith("A row needs a label.");
    // The field stays open with the text.
    expect(await screen.findByRole("textbox", { name: n("Team size label") })).toHaveValue(" ");
    type(n("Team size label"), "experience areas");
    expect(onInvalid).toHaveBeenLastCalledWith("There is already a row called Experience areas.");
    expect(onChange).toHaveBeenCalledTimes(1);
  });

  it("removes a row with its x", async () => {
    const { onChange } = renderFacts();

    fireEvent.click(screen.getByRole("button", { name: `Remove Experience areas from ${OWNER}` }));

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(lastFacts(onChange)).toEqual({ user_scale: "thousands", team_size: 3, level: FACTS.level });
  });

  it("offers suggested rows while no row has their label, and saves one once it gets a value", async () => {
    const facts = { languages: ["English"] };
    const { onChange } = renderFacts({ facts, suggested: ["Work authorization", "Languages"] });

    expect(labels()).toEqual(["Languages", "Work authorization"]);
    addChip("Work authorization", "EU citizen");

    await waitFor(() => expect(onChange).toHaveBeenCalled());
    expect(lastFacts(onChange)).toEqual({ languages: ["English"], "Work authorization": "EU citizen" });
  });

  it("only reads while Curri's version is pending: no adds, removes or suggested rows", () => {
    renderFacts({ disabled: true, suggested: ["Notice period"] });

    expect(labels()).toEqual(["Experience areas", "User scale", "Team size", "Level"]);
    expect(screen.queryByRole("button", { name: n("Add a row to the facts") })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Remove / })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /^Add to / })).not.toBeInTheDocument();
  });

  it("keeps labels and values within the limits and stops adding chips at 20", () => {
    const many = Array.from({ length: 20 }, (_, index) => `Tool ${index + 1}`);
    renderFacts({ facts: { tools: many } });

    expect(screen.queryByRole("button", { name: `Add to ${n("Tools")}` })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${esc(n("Tools label"))}: `) }));
    expect(screen.getByRole("textbox", { name: n("Tools label") })).toHaveAttribute("maxLength", "50");
    fireEvent.click(screen.getByRole("button", { name: new RegExp(`^${esc(`Value 1 for ${n("Tools")}`)}: `) }));
    expect(screen.getByRole("textbox", { name: `Value 1 for ${n("Tools")}` })).toHaveAttribute("maxLength", "200");
  });

  it("shows nothing for an entry with no facts that cannot take them", () => {
    const { container } = renderFacts({ facts: {}, canAdd: false });

    expect(container).toBeEmptyDOMElement();
  });
});

describe("factValue", () => {
  it("keeps untouched values, types an edited one like the value it replaces, and keeps a list a list", () => {
    expect(factValue(["3", "true", "x"], [3, true, "a"])).toEqual([3, true, "x"]);
    expect(factValue(["4", "true", "a"], [3, true, "a"])).toEqual([4, true, "a"]);
    expect(factValue(["Yes", "a"], [3, true, "a"])).toEqual([true, "a"]);
    expect(factValue(["React"], ["React", "Go"])).toEqual(["React"]);
    expect(factValue(["5"], 3)).toBe(5);
    // A second chip keeps numbers numbers when every value is one, else the list is text.
    expect(factValue(["3", "6"], 3)).toEqual([3, 6]);
    expect(factValue(["3", "six"], 3)).toEqual(["3", "six"]);
    expect(factValue(["Yes", "No"], true)).toEqual(["Yes", "No"]);
    expect(factValue(["No"], true)).toBe(false);
    expect(factValue(["EU"], null)).toBe("EU");
    expect(factValue([], "x")).toBeUndefined();
  });
});

describe("typedValue", () => {
  it("reads only plain decimals as numbers, and Yes, No, true or false as a yes/no", () => {
    expect(typedValue("12", 3)).toBe(12);
    expect(typedValue(" -3.5 ", 3)).toBe(-3.5);
    expect(typedValue("0x10", 3)).toBe("0x10");
    expect(typedValue("1e3", 3)).toBe("1e3");
    expect(typedValue("Infinity", 3)).toBe("Infinity");
    expect(typedValue("YES", false)).toBe(true);
    expect(typedValue("false", true)).toBe(false);
    expect(typedValue("maybe", true)).toBe("maybe");
    expect(typedValue("12", "a")).toBe("12");
  });
});
