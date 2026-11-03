"use client";

/**
 * The field lab's tuner panel: scene picker, sliders, copy and paste of the
 * settings as JSON. Rendered by `FieldLab`, in development only.
 */
import { useEffect, useRef, useState, type FocusEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import Select from "@mui/material/Select";
import Slider from "@mui/material/Slider";
import Stack from "@mui/material/Stack";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { FIELD_NARROW_WIDTH } from "../fieldPoints";
import { GLOBE_CONTROLS, GLOBE_GROUPS, readNumber } from "./globeControls";
import { GLOBE_SCENE_ID, LAB_CAMERA_RANGE, LAB_SCENES, labScene, useFieldLab } from "./store";
import { LAB_LOOK, type SceneParam } from "./types";

const AXES = ["x", "y", "z"] as const;

function decimals(step: number): number {
  const text = String(step);
  return text.includes(".") ? text.length - text.indexOf(".") - 1 : 0;
}

interface SliderRowProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
}

function SliderRow({ label, value, min, max, step, onChange }: SliderRowProps) {
  return (
    <Box sx={{ mb: 0.5 }}>
      <Stack direction="row" spacing={1} sx={{ justifyContent: "space-between" }}>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          {label}
        </Typography>
        <Typography variant="caption" sx={{ fontVariantNumeric: "tabular-nums" }}>
          {value.toFixed(decimals(step))}
        </Typography>
      </Stack>
      <Slider size="small" aria-label={label} value={value} min={min} max={max} step={step} onChange={(_, next) => onChange(next as number)} />
    </Box>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box sx={{ mt: 1.5 }}>
      <Typography
        variant="overline"
        sx={{
          color: "text.secondary",
          display: "block",
          lineHeight: 1.6
        }}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

export interface FieldLabPanelProps {
  /** True when the globe places jobs by the board's real counts, false for the lab's placeholder. */
  placementReal: boolean;
  /** The canvas's width in CSS px, null before it is measured: which globe layout is active. */
  canvasWidth: number | null;
}

export default function FieldLabPanel({ placementReal, canvasWidth }: FieldLabPanelProps) {
  // Portaled to the body: the hero's field layer is masked and behind the page.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const [open, setOpen] = useState(true);
  const [copied, setCopied] = useState(false);
  const [shownJson, setShownJson] = useState<string | null>(null);
  const [pasting, setPasting] = useState(false);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState<string | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const sceneId = useFieldLab((state) => state.sceneId);
  const globe = useFieldLab((state) => state.globe);
  const look = useFieldLab((state) => state.looks[labScene(state.sceneId).id]);
  const params = useFieldLab((state) => state.params[labScene(state.sceneId).id]);
  const camera = useFieldLab((state) => state.cameras[labScene(state.sceneId).id]);
  const { setScene, setGlobe, setLook, setParam, setCamera, resetScene, restart, exportJson, applyJson } = useFieldLab.getState();
  const scene = labScene(sceneId);
  const isGlobe = sceneId === GLOBE_SCENE_ID;
  const about = LAB_SCENES.find((option) => option.id === sceneId)?.about;
  const sliderFor = (param: SceneParam) => (
    <SliderRow
      key={param.key}
      label={param.label}
      value={params[param.key] ?? param.value}
      min={param.min}
      max={param.max}
      step={param.step}
      onChange={(value) => setParam(param.key, value)}
    />
  );

  const copy = async () => {
    const json = exportJson();
    try {
      await navigator.clipboard.writeText(json);
      setShownJson(null);
      setCopied(true);
      clearTimeout(copiedTimer.current);
      copiedTimer.current = setTimeout(() => setCopied(false), 1500);
    } catch {
      setShownJson(json);
    }
  };

  const apply = () => {
    const message = applyJson(pasted);
    setError(message);
    if (!message) {
      setPasting(false);
      setPasted("");
    }
  };

  if (!mounted) return null;

  if (!open) {
    return createPortal(
      <Button
        size="small"
        variant="contained"
        onClick={() => setOpen(true)}
        sx={{ position: "fixed", top: 72, right: 12, zIndex: 1500, pointerEvents: "auto" }}
      >
        Field lab
      </Button>,
      document.body
    );
  }

  return createPortal(
    <Box
      sx={(theme) => ({
        position: "fixed",
        top: 72,
        right: 12,
        zIndex: 1500,
        width: 310,
        maxWidth: "calc(100vw - 24px)",
        maxHeight: "calc(100vh - 84px)",
        overflowY: "auto",
        p: 1.5,
        pointerEvents: "auto",
        bgcolor: "background.paper",
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.shape.borderRadius}px`,
      })}
    >
      <Stack
        direction="row"
        sx={{
          justifyContent: "space-between",
          alignItems: "center",
          mb: 1
        }}>
        <Typography variant="subtitle2">Field lab</Typography>
        <Button size="small" onClick={() => setOpen(false)}>
          Collapse
        </Button>
      </Stack>

      {/* The menu opens in its own layer (z-index 1300 by default): above the panel's 1500, or it opens hidden behind it. */}
      <Select
        size="small"
        fullWidth
        value={sceneId}
        onChange={(event) => setScene(event.target.value)}
        inputProps={{ "aria-label": "Scene" }}
        MenuProps={{ sx: { zIndex: 1600 } }}
      >
        {LAB_SCENES.map((option) => (
          <MenuItem key={option.id} value={option.id}>
            {option.label}
          </MenuItem>
        ))}
      </Select>
      <Typography
        variant="caption"
        sx={{
          color: "text.secondary",
          display: "block",
          mt: 0.5
        }}>
        {about}
      </Typography>

      {isGlobe && (
        <>
          <Typography
            variant="caption"
            sx={{
              color: "text.secondary",
              display: "block",
              mt: 1
            }}>
            {placementReal ? "Placement: real counts" : "Placement: placeholder, the stats have no per-country counts yet"}
          </Typography>
          {GLOBE_GROUPS.map((group) => (
            <Group key={group} title={group}>
              {group === "Phone layout" && canvasWidth !== null && (
                <Typography
                  variant="caption"
                  sx={{
                    color: "text.secondary",
                    display: "block",
                    mb: 0.5
                  }}>
                  {canvasWidth < FIELD_NARROW_WIDTH ? `Active layout: phone, under ${FIELD_NARROW_WIDTH} px` : "Active layout: desktop"}
                </Typography>
              )}
              {GLOBE_CONTROLS.filter((control) => control.group === group).map((control) => (
                <SliderRow
                  key={control.path.join(".")}
                  label={control.label}
                  value={readNumber(globe, control.path) ?? control.min}
                  min={control.min}
                  max={control.max}
                  step={control.step}
                  onChange={(value) => setGlobe(control.path, value)}
                />
              ))}
            </Group>
          ))}
        </>
      )}

      {!isGlobe && (
        <>
          <Group title="Scene">{scene.params.map(sliderFor)}</Group>

          <Group title="Look">
            {LAB_LOOK.map((param) => (
              <SliderRow
                key={param.key}
                label={param.label}
                value={look[param.key]}
                min={param.min}
                max={param.max}
                step={param.step}
                onChange={(value) => setLook(param.key, value)}
              />
            ))}
          </Group>

          <Group title="Camera">
            {(["position", "target"] as const).map((which) =>
              AXES.map((axis, index) => (
                <SliderRow
                  key={`${which}${axis}`}
                  label={`${which === "position" ? "Position" : "Target"} ${axis}`}
                  value={camera[which][index]}
                  min={LAB_CAMERA_RANGE.min}
                  max={LAB_CAMERA_RANGE.max}
                  step={LAB_CAMERA_RANGE.step}
                  onChange={(value) => setCamera(which, index as 0 | 1 | 2, value)}
                />
              ))
            )}
          </Group>
        </>
      )}

      <Stack direction="row" spacing={1} useFlexGap sx={{ mt: 1.5, flexWrap: "wrap" }}>
        <Button size="small" variant="outlined" onClick={copy}>
          {copied ? "Copied" : "Copy JSON"}
        </Button>
        <Button size="small" variant="outlined" onClick={() => setPasting((value) => !value)}>
          Paste JSON
        </Button>
        <Button size="small" variant="outlined" onClick={resetScene}>
          Reset scene
        </Button>
        {!isGlobe && (
          <Button size="small" variant="outlined" onClick={restart}>
            Restart
          </Button>
        )}
      </Stack>

      {shownJson !== null && (
        <TextField
          size="small"
          multiline
          fullWidth
          minRows={4}
          maxRows={10}
          value={shownJson}
          label="Copy this JSON"
          sx={{ mt: 1 }}
          slotProps={{ htmlInput: { readOnly: true, onFocus: (event: FocusEvent<HTMLTextAreaElement>) => event.currentTarget.select() } }}
        />
      )}

      {pasting && (
        <Box sx={{ mt: 1 }}>
          <TextField
            size="small"
            multiline
            fullWidth
            minRows={4}
            maxRows={10}
            value={pasted}
            label="Paste JSON"
            onChange={(event) => setPasted(event.target.value)}
            error={Boolean(error)}
            helperText={error ?? undefined}
          />
          <Button size="small" variant="contained" onClick={apply} sx={{ mt: 1 }}>
            Apply
          </Button>
        </Box>
      )}
    </Box>,
    document.body
  );
}
