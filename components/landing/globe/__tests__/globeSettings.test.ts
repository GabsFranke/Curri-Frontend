import { FIELD_NARROW_WIDTH, fieldFov } from "../../fieldPoints";
import { GLOBE_CAMERA_DISTANCE, GLOBE_SETTINGS, globeDisc, globeFrame } from "../globeSettings";

/** CSS px per world unit on the globe's plane: the fov holds this the same at every canvas height. */
function pxPerUnit(heightPx: number): number {
  return heightPx / 2 / (GLOBE_CAMERA_DISTANCE * Math.tan((fieldFov(heightPx) * Math.PI) / 360));
}

describe("globeFrame", () => {
  it("uses the desktop layout from the narrow width up and the phone layout under it", () => {
    const desktop = globeFrame(FIELD_NARROW_WIDTH, 660, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE);
    const phone = globeFrame(FIELD_NARROW_WIDTH - 1, 660, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE);

    // Desktop: left of center and half way down; phone: centered and above the middle.
    expect(desktop.center[0]).toBeLessThan(0);
    expect(desktop.center[1]).toBeCloseTo(0, 10);
    expect(phone.center[0]).toBeCloseTo(0, 10);
    expect(phone.center[1]).toBeGreaterThan(0);
    expect(desktop.center[2]).toBe(0);
  });

  it("puts the center at its shares of the canvas, in px", () => {
    const [width, height] = [1440, 660];
    const { center } = globeFrame(width, height, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE);

    const scale = pxPerUnit(height);
    expect(width / 2 + center[0] * scale).toBeCloseTo(GLOBE_SETTINGS.desktop.x * width, 6);
    expect(height / 2 - center[1] * scale).toBeCloseTo(GLOBE_SETTINGS.desktop.y * height, 6);
  });

  it("draws a diameter of size times the smaller side, in px", () => {
    const wide = globeFrame(1440, 660, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE);
    const tall = globeFrame(390, 844, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE);

    expect(2 * wide.radius * pxPerUnit(660)).toBeCloseTo(GLOBE_SETTINGS.desktop.size * 660, 6);
    expect(2 * tall.radius * pxPerUnit(844)).toBeCloseTo(GLOBE_SETTINGS.phone.size * 390, 6);
  });

  it("keeps the on-screen size in px when only the height changes", () => {
    // A phone width: the smaller side is the width, so the size in px does not depend on the height.
    const sizes = [600, 844, 1100].map((height) => 2 * globeFrame(390, height, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE).radius * pxPerUnit(height));

    expect(sizes[1]).toBeCloseTo(sizes[0], 6);
    expect(sizes[2]).toBeCloseTo(sizes[0], 6);
  });

  it("keeps the same world size at the same height whatever the width", () => {
    const narrow = globeFrame(900, 660, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE);
    const wide = globeFrame(1800, 660, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE);

    expect(narrow.radius).toBeCloseTo(wide.radius, 10);
  });
});

describe("globeDisc", () => {
  it("puts the desktop globe at its shares of the canvas, with half its size as the radius", () => {
    const disc = globeDisc(1440, 660, GLOBE_SETTINGS);

    expect(disc.x).toBeCloseTo(GLOBE_SETTINGS.desktop.x * 1440, 10);
    expect(disc.y).toBeCloseTo(GLOBE_SETTINGS.desktop.y * 660, 10);
    expect(disc.radius).toBeCloseTo((GLOBE_SETTINGS.desktop.size * 660) / 2, 10);
  });

  it("uses the phone layout under the narrow width, sized by the smaller side", () => {
    const disc = globeDisc(390, 844, GLOBE_SETTINGS);

    expect(disc.x).toBeCloseTo(GLOBE_SETTINGS.phone.x * 390, 10);
    expect(disc.y).toBeCloseTo(GLOBE_SETTINGS.phone.y * 844, 10);
    expect(disc.radius).toBeCloseTo((GLOBE_SETTINGS.phone.size * 390) / 2, 10);
  });

  it("agrees with the frame's radius in px", () => {
    const [width, height] = [1440, 660];

    expect(globeDisc(width, height, GLOBE_SETTINGS).radius).toBeCloseTo(globeFrame(width, height, GLOBE_SETTINGS, GLOBE_CAMERA_DISTANCE).radius * pxPerUnit(height), 6);
  });
});
