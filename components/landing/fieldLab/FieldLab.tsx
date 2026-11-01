"use client";

/**
 * The field lab, for development: what `HeroField` renders in place of the
 * production canvas, so the tuner can switch scenes. "Globe (production)" is
 * the production `HeroGlobeCanvas` with the settings from the tuner's store;
 * the other scenes render through the lab's own canvas. Loaded by `HeroField`
 * only when `process.env.NODE_ENV` is "development".
 */
import { useEffect, useRef, useState, type ComponentType } from "react";
import type { HeroGlobeCanvasProps } from "../HeroGlobeCanvas";
import { FIELD_WIDTH } from "../fieldPoints";
import FieldLabPanel from "./FieldLabPanel";
import LabCanvas from "./LabCanvas";
import { placeholderCounts } from "./placeholderCounts";
import { GLOBE_SCENE_ID, useFieldLab } from "./store";

export interface FieldLabProps {
  /** The production globe canvas, as `HeroField` loaded it. */
  Globe: ComponentType<HeroGlobeCanvasProps>;
  /** What production gives the globe canvas, apart from its settings; without `counts` the lab places jobs by a placeholder. */
  globeProps: Omit<HeroGlobeCanvasProps, "settings">;
  /** Open jobs per day of age, for the engine scenes. */
  ageHistogram?: number[];
}

export default function FieldLab({ Globe, globeProps, ageHistogram }: FieldLabProps) {
  const sceneId = useFieldLab((state) => state.sceneId);
  const settings = useFieldLab((state) => state.globe);
  const hostRef = useRef<HTMLDivElement>(null);
  const [canvasWidth, setCanvasWidth] = useState<number | null>(null);

  // The canvas's width, for the panel's note on which globe layout is active.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const measure = () => setCanvasWidth(host.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <div ref={hostRef} style={{ position: "absolute", inset: 0 }}>
        {sceneId === GLOBE_SCENE_ID ? (
          <Globe {...globeProps} counts={globeProps.counts ?? placeholderCounts()} settings={settings} />
        ) : (
          <LabCanvas
            points={globeProps.points}
            weight={globeProps.weight}
            pointer={globeProps.pointer}
            span={FIELD_WIDTH}
            ageHistogram={ageHistogram}
            onContextLost={globeProps.onContextLost}
          />
        )}
      </div>
      <FieldLabPanel placementReal={globeProps.counts !== undefined} canvasWidth={canvasWidth} />
    </>
  );
}
