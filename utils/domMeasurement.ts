/**
 * Creates a temporary measurement element to calculate the pixel value of a given unit.
 * @param unit The CSS unit to measure (e.g., 'rem', 'em', '%').
 * @param targetElement The element to append the measurement div to. Defaults to document.body.
 * @returns The pixel value of 1 unit.
 */
export const getLiveUnitInPixels = (
  unit: string,
  targetElement: HTMLElement | null
): number => {
  const parent = targetElement || document.body;

  // Create a temporary element to measure the unit
  const measurementElement = document.createElement("div");
  measurementElement.style.position = "absolute";
  measurementElement.style.visibility = "hidden";
  measurementElement.style.width = `1${unit}`;

  parent.appendChild(measurementElement);
  const pixelValue = measurementElement.offsetWidth;
  parent.removeChild(measurementElement);

  return pixelValue;
};
