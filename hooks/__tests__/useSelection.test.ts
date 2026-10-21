import { act, renderHook } from "@testing-library/react";
import { useSelection } from "../useSelection";

const setup = (initial: readonly string[] | undefined) =>
  renderHook(({ ids }: { ids: readonly string[] | undefined }) => useSelection(ids), {
    initialProps: { ids: initial },
  });

const selected = (result: { current: ReturnType<typeof useSelection> }) => [...result.current.selectedIds].sort();

describe("useSelection", () => {
  it("toggles an item on and off", () => {
    const { result } = setup(["a", "b"]);

    act(() => result.current.toggle("a"));
    expect(selected(result)).toEqual(["a"]);

    act(() => result.current.toggle("a"));
    expect(selected(result)).toEqual([]);
  });

  it("adds a Shift range in render order, duplicates removed", () => {
    // "b" shows twice (two tag groups): the range holds it once.
    const { result } = setup(["a", "b", "c", "b", "d", "e"]);

    act(() => result.current.toggle("a", 0));
    act(() => result.current.selectRange("d", 4));
    expect(selected(result)).toEqual(["a", "b", "c", "d"]);

    // Backwards: the second "b" (position 3) lies between "e" and "c".
    act(() => result.current.clear());
    act(() => result.current.toggle("e", 5));
    act(() => result.current.selectRange("c", 2));
    expect(selected(result)).toEqual(["b", "c", "d", "e"]);
  });

  it("cuts a Shift range at the copies that were clicked", () => {
    // Tag groups backend: [X, Y] and remote: [Z, X].
    const { result } = setup(["X", "Y", "Z", "X"]);

    act(() => result.current.toggle("Z", 2));
    act(() => result.current.selectRange("X", 3));

    expect(selected(result)).toEqual(["X", "Z"]);
  });

  it("falls back to an item's first copy when a position no longer shows it", () => {
    const { result } = setup(["a", "b", "c"]);

    act(() => result.current.toggle("a", 7));
    act(() => result.current.selectRange("c", 0));

    expect(selected(result)).toEqual(["a", "b", "c"]);
  });

  it("toggles on a Shift click without an anchor", () => {
    const { result } = setup(["a", "b", "c"]);

    act(() => result.current.selectRange("b"));

    expect(selected(result)).toEqual(["b"]);
  });

  it("selects all rendered items once, and a group's items on and off", () => {
    const { result } = setup(["a", "b", "a", "c"]);

    act(() => result.current.selectAll());
    expect(selected(result)).toEqual(["a", "b", "c"]);

    act(() => result.current.setMany(["a", "b"], false));
    expect(selected(result)).toEqual(["c"]);

    act(() => result.current.setMany(["a"], true));
    expect(selected(result)).toEqual(["a", "c"]);
  });

  it("drops items that stop rendering (a filter or a collapsed group), and keeps them out", () => {
    const { result, rerender } = setup(["a", "b", "c"]);
    act(() => result.current.selectAll());

    // A group with "b" and "c" collapses.
    rerender({ ids: ["a"] });
    expect(selected(result)).toEqual(["a"]);

    // It opens again: "b" and "c" are not selected any more.
    rerender({ ids: ["a", "b", "c"] });
    expect(selected(result)).toEqual(["a"]);
  });

  it("drops nothing while the list is still loading", () => {
    const { result, rerender } = setup(["a", "b"]);
    act(() => result.current.selectAll());

    rerender({ ids: undefined });
    expect(selected(result)).toEqual(["a", "b"]);

    rerender({ ids: ["a", "b"] });
    expect(selected(result)).toEqual(["a", "b"]);
  });

  it("clears and replaces the selection", () => {
    const { result } = setup(["a", "b", "c"]);
    act(() => result.current.selectAll());

    act(() => result.current.replace(["b"]));
    expect(selected(result)).toEqual(["b"]);

    act(() => result.current.clear());
    expect(selected(result)).toEqual([]);
  });
});
