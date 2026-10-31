import { earthLand } from "../../globe/earth";
import { GLOBE_SETTINGS } from "../../globe/globeSettings";
import { placeholderCounts } from "../placeholderCounts";
import { useFieldLab } from "../store";

describe("placeholderCounts", () => {
  it("weights a country by its land points, a country with none by 1, and puts 15% of the jobs on the ring", () => {
    const { countries, placeless } = placeholderCounts();

    const land = earthLand();
    const us = land.codes.indexOf("US");
    expect(countries.US).toBe(land.country.filter((country) => country === us).length);
    expect(countries.SG).toBe(1);
    const placed = Object.values(countries).reduce((sum, jobs) => sum + jobs, 0);
    expect(placeless / (placed + placeless)).toBeCloseTo(0.15, 3);
  });
});

describe("field lab store", () => {
  beforeEach(() => {
    useFieldLab.setState({ sceneId: "globe", globe: GLOBE_SETTINGS });
  });

  it("opens on the production globe with the production settings", () => {
    expect(useFieldLab.getState().sceneId).toBe("globe");
    expect(useFieldLab.getState().globe).toEqual(GLOBE_SETTINGS);
  });

  it("copies the globe as JSON that pastes into GLOBE_SETTINGS, and reads it back", () => {
    useFieldLab.getState().setGlobe(["desktop", "x"], 0.55);
    useFieldLab.getState().setGlobe(["spin"], -0.2);

    const json = JSON.parse(useFieldLab.getState().exportJson());

    expect(json.scene).toBe("globe");
    expect(json.settings).toEqual({ ...GLOBE_SETTINGS, spin: -0.2, desktop: { ...GLOBE_SETTINGS.desktop, x: 0.55 } });

    useFieldLab.getState().resetScene();
    expect(useFieldLab.getState().globe).toEqual(GLOBE_SETTINGS);
    expect(useFieldLab.getState().applyJson(JSON.stringify(json))).toBeNull();
    expect(useFieldLab.getState().globe).toEqual(json.settings);
  });

  it("clamps pasted values to the sliders' ranges and keeps what the paste leaves out", () => {
    const error = useFieldLab.getState().applyJson(JSON.stringify({ scene: "globe", settings: { dotSize: 99, tilt: -99, phone: { y: 0.7 }, spin: "fast" } }));

    expect(error).toBeNull();
    const { globe } = useFieldLab.getState();
    expect(globe.dotSize).toBe(3);
    expect(globe.tilt).toBe(-45);
    expect(globe.phone).toEqual({ ...GLOBE_SETTINGS.phone, y: 0.7 });
    expect(globe.spin).toBe(GLOBE_SETTINGS.spin);
  });

  it("rejects text that is not JSON for a known scene", () => {
    expect(useFieldLab.getState().applyJson("{")).toBe("That is not valid JSON.");
    expect(useFieldLab.getState().applyJson("[]")).toBe("Expected a JSON object.");
    expect(useFieldLab.getState().applyJson(JSON.stringify({ scene: "nope" }))).toBe("Unknown scene: nope.");
  });
});
