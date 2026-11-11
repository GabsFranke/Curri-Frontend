"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { createSceneDrawer, isSceneSuperseded, type SceneDrawer, type ScenePictures } from "@/lib/scenes/sceneHost";
import type { ComposedTemplate, StyleVariables } from "@/types/style.types";

interface UseScenePicturesReturn {
  /** The browser draws this template's 3D pictures: its renders leave the styles out and send `scenes: false`. */
  browserScenes: boolean;
  /** The pictures for the styles drawn last; null until the first draw, and after another template starts. */
  pictures: ScenePictures | null;
}

/**
 * A template with 3D draws its pictures in the browser, on every style change with no settle delay
 * (the drawer keeps the newest request, so a slider drag draws what it can and ends on its last value).
 * It does so when the compose response carries the scene. Without it (an older backend), or after a
 * draw fails (no WebGL2 or OffscreenCanvas, a scene error, a timeout), `browserScenes` is false for that
 * template and the server bakes the pictures, as it does for a PDF.
 */
export const useScenePictures = (
  templateId: string | null,
  composed: ComposedTemplate | null | undefined,
  styles: StyleVariables
): UseScenePicturesReturn => {
  const [failedFor, setFailedFor] = useState<string | null>(null);
  const [drawn, setDrawn] = useState<{ key: string; pictures: ScenePictures } | null>(null);

  const sceneJs = composed?.has_scenes ? composed.scene_js : undefined;
  const scale = composed?.has_scenes ? composed.scene_scale : undefined;
  const version = composed?.has_scenes ? composed.scene_runtime_version : undefined;
  const browserScenes = !!sceneJs && !!version && scale !== undefined && failedFor !== templateId;
  const key = `${templateId}|${version}|${scale}|${sceneJs}`;

  const styleJson = useMemo(() => JSON.stringify(styles), [styles]);
  const stylesRef = useRef(styles);
  stylesRef.current = styles;
  const keyRef = useRef(key);
  keyRef.current = key;

  // One drawer for the hook's life, so only its newest request waits.
  const drawerRef = useRef<SceneDrawer | null>(null);
  useEffect(() => {
    const drawer = createSceneDrawer();
    drawerRef.current = drawer;
    return () => {
      drawer.dispose();
      drawerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const drawer = drawerRef.current;
    if (!browserScenes || !drawer || !sceneJs || !version || scale === undefined) return;
    const drawnKey = key;
    drawer.draw(sceneJs, stylesRef.current, scale, version).then(
      (pictures) => {
        // A picture of an earlier style is still shown while a newer one draws, but not another template's.
        if (keyRef.current === drawnKey) setDrawn({ key: drawnKey, pictures });
      },
      (error: unknown) => {
        if (isSceneSuperseded(error) || keyRef.current !== drawnKey) return;
        console.warn("[useScenePictures] The browser could not draw the scene, the server will:", error);
        setFailedFor(templateId);
      }
    );
    // `key` and `styleJson` stand for the scene and the styles; the values are read from the latest render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [browserScenes, key, styleJson]);

  // After a failure the server's render carries its own pictures: one the browser drew earlier would
  // go in beside them, since the frame only reuses the img it made itself.
  return { browserScenes, pictures: browserScenes && drawn?.key === key ? drawn.pictures : null };
};

export default useScenePictures;
