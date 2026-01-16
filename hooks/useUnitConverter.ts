import { useState, useEffect, useRef, useCallback } from "react";
import { getLiveUnitInPixels } from "@/utils/domMeasurement";

type UnitMap = Map<string, number>;
type UnitConfig = { min: number; max: number; step: number };
type UnitConfigMap = Map<string, UnitConfig>;

export const useUnitConverter = (
  supportedUnits: readonly string[],
  initialValue: number,
  initialUnit: string,
  elementRef: React.RefObject<HTMLElement | null>
) => {
  const [isInitialized, setIsInitialized] = useState(false);
  const conversionFactorsRef = useRef<UnitMap>(new Map());
  const unitConfigsRef = useRef<UnitConfigMap>(new Map());
  
  // Store initial values in refs to prevent recalculation on value changes
  const initialValueRef = useRef(initialValue);
  const initialUnitRef = useRef(initialUnit);

  useEffect(() => {
    if (elementRef.current && !isInitialized) {
      const factors: UnitMap = new Map();
      for (const unit of supportedUnits) {
        factors.set(unit, getLiveUnitInPixels(unit, elementRef.current));
      }
      conversionFactorsRef.current = factors;

      const configs: UnitConfigMap = new Map();
      // Use the ref values instead of props to prevent recalculation
      const fromUnitInPx = factors.get(initialUnitRef.current) || 1;
      const initialValueInPx = initialValueRef.current * fromUnitInPx;

      for (const unit of supportedUnits) {
        if (unit === "%") {
          configs.set(unit, { min: 0, max: 100, step: 1 });
        } else {
          const toUnitInPx = factors.get(unit) || 1;
          const convertedValue =
            toUnitInPx > 0 ? initialValueInPx / toUnitInPx : 0;

          const min = convertedValue / 2;
          const max = convertedValue * 3;
          const step = max > min ? (max - min) / 100 : 0.1;

          configs.set(unit, { min, max, step });
        }
      }
      unitConfigsRef.current = configs;
      setIsInitialized(true);
    }
    // Remove initialValue and initialUnit from dependencies - only calculate once on mount
  }, [elementRef, isInitialized, supportedUnits]);

  const convertValue = useCallback(
    (value: number, fromUnit: string, toUnit: string) => {
      if (!isInitialized) return value; // Don't convert if not ready
      const fromFactor = conversionFactorsRef.current.get(fromUnit) || 1;
      const toFactor = conversionFactorsRef.current.get(toUnit) || 1;
      if (toFactor === 0) return value;
      const valueInPx = value * fromFactor;
      return valueInPx / toFactor;
    },
    [isInitialized]
  );

  return {
    isReady: isInitialized,
    convertValue,
    unitConfigs: unitConfigsRef.current,
  };
};
