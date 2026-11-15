"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import ButtonBase from "@mui/material/ButtonBase";
import Typography from "@mui/material/Typography";
import useMediaQuery from "@mui/material/useMediaQuery";
import { useTheme, type Theme } from "@mui/material/styles";
import PauseIcon from "@mui/icons-material/Pause";
import PlayArrowIcon from "@mui/icons-material/PlayArrow";
import ReplayIcon from "@mui/icons-material/Replay";
import { LogoMark, PublicSection, SectionHead } from "@/components/public";
import { MODEL_PRICES } from "@/lib/pricing";
import { REDUCED_MOTION, createLoop, ignoreStop, usePrefersReducedMotion, watchVisibility } from "./motion";
import { SAMPLE_PEOPLE, samplePeople } from "./samplePersonas";
import SampleInspector from "./sample/SampleInspector";
import { loadPersona, loadTemplate, type PersonaFile, type TemplateFile } from "./sample/sampleFiles";
import { START_STATE, applyStep, buildRun, finalState, sampleKeywords, sampleSummary, shiftTimes, type RunState } from "./sample/sampleRun";

const visuallyHidden = {
  position: "absolute",
  width: "1px",
  height: "1px",
  m: "-1px",
  p: 0,
  border: 0,
  overflow: "hidden",
  clip: "rect(0 0 0 0)",
  whiteSpace: "nowrap",
} as const;

// The chat (its markdown renderer) and the CV view are not in the home page's first bundle, and they load only
// once the section nears the viewport. Until then the panes are empty and keep their size and look.
const CanvasPlaceholder = () => <Box sx={{ height: "100%" }} />;
const ChatPlaceholder = () => <Box sx={{ flex: 1, minHeight: 0 }} />;
const SampleCanvas = dynamic(() => import("./sample/SampleCanvas"), { ssr: false, loading: CanvasPlaceholder });
const SampleChat = dynamic(() => import("./sample/SampleChat"), { ssr: false, loading: ChatPlaceholder });

/** How far below the viewport the section is when its files and chunks start loading. */
const NEAR_MARGIN = "200px";

/** The share of the sample in view that starts it. It pauses only once none of it is. */
const START_SHARE = 0.35;

/** While paused, the work line's clock is held by moving its start on this often. */
const HOLD_TICK_MS = 250;

/** A step that came this much later than its wait means the run was held (paused, out of view) meanwhile. */
const HELD_MS = 250;

/** What shows before the persona's file has loaded: the end of a run with no chat and no CV yet. */
const BEFORE_FILES: RunState = { ...START_STATE, scored: true, done: true };

/** The height of the frame's body on a desktop, and of its parts on a phone. */
const BODY_HEIGHT = 680;
const PHONE_CANVAS_HEIGHT = 660;
const PHONE_INSPECTOR_HEIGHT = 520;
const SHEET_HEIGHT = 260;
const SHEET_COLLAPSED_HEIGHT = 110;

const templateKey = (lang: string, personId: string, slug: string) => `${lang}/${personId}/${slug}`;

/**
 * The files of the person shown, in the page's language: its own file and its templates, read
 * when needed (the person's file and its own template as the section mounts, another template
 * when it is picked). `template` is the one picked, or the one shown until it has loaded.
 * Nothing is read until `enabled`. When the language has no files, the sample is the English one:
 * `lang` is the language it plays in.
 */
function useSampleFiles(personId: string, picked: string | null, enabled: boolean, locale: string) {
  const [persona, setPersona] = useState<{ file: PersonaFile; lang: string } | null>(null);
  const [templates, setTemplates] = useState<Record<string, TemplateFile>>({});
  const [shown, setShown] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const [missing, setMissing] = useState<string | null>(null);
  const lang = missing === locale ? "en" : locale;
  const file = persona?.file.persona === personId && persona.lang === lang ? persona.file : null;
  const slug = picked ?? file?.templates[0]?.slug ?? null;

  useEffect(() => {
    if (!enabled) return;
    let current = true;
    setFailed(false);
    loadPersona(personId, lang).then(
      (loaded) => current && setPersona({ file: loaded, lang }),
      () => {
        if (!current) return;
        if (lang === "en") setFailed(true);
        else setMissing(locale);
      }
    );
    return () => {
      current = false;
    };
  }, [personId, enabled, lang, locale]);

  useEffect(() => {
    if (!enabled || !slug) return;
    let current = true;
    loadTemplate(personId, slug, lang).then(
      (loaded) => {
        if (!current) return;
        setTemplates((all) => ({ ...all, [templateKey(lang, personId, slug)]: loaded }));
        setShown(templateKey(lang, personId, slug));
      },
      // The persona's file decides whether the language has files; a template alone failing is a failure.
      () => current && setFailed(true)
    );
    return () => {
      current = false;
    };
  }, [personId, slug, enabled, lang]);

  const template =
    (slug && templates[templateKey(lang, personId, slug)]) || (shown?.startsWith(`${lang}/${personId}/`) ? templates[shown] : null) || null;
  return { persona: file, template, slug, failed, lang };
}

/*
 * Nothing outside the sample moves while it plays: the frame has fixed heights
 * and each part scrolls on its own. A desktop is the workspace (inspector, CV,
 * chat); a phone has the CV with the chat docked over its lower half as a sheet,
 * and the inspector under it.
 */
const appSx = (theme: Theme) => {
  const { radius, shadow, motion } = theme.tokens;
  const line = `1px solid ${theme.palette.divider}`;
  const phone = theme.breakpoints.down("md");
  return {
    border: line,
    borderRadius: `${radius.xl}px`,
    bgcolor: "background.paper",
    boxShadow: shadow.lg,
    overflow: "hidden",
    [REDUCED_MOTION]: { "& *, & *::after": { animation: "none !important", transition: "none !important" } },
    "&[data-paused] *, &[data-paused] *::after": { animationPlayState: "paused !important" },
    "& .top": {
      display: "flex",
      alignItems: "center",
      gap: 1.5,
      minHeight: 50,
      px: 1.75,
      py: 0.75,
      borderBottom: line,
      typography: "body2",
      color: "text.secondary",
      "& b": { color: "text.primary", fontWeight: 500 },
    },
    "& .body": {
      display: "grid",
      gridTemplateColumns: "300px minmax(0, 1fr) 360px",
      gridTemplateRows: "minmax(0, 1fr)",
      height: BODY_HEIGHT,
      [phone]: { gridTemplateColumns: "minmax(0, 1fr)", gridTemplateRows: `${PHONE_CANVAS_HEIGHT}px ${PHONE_INSPECTOR_HEIGHT}px`, height: "auto" },
    },
    "& .inspector": {
      gridColumn: 1,
      gridRow: 1,
      minWidth: 0,
      minHeight: 0,
      borderRight: line,
      [phone]: { gridRow: 2, borderRight: 0, borderTop: line },
    },
    "& .canvas": { gridColumn: 2, gridRow: 1, minWidth: 0, minHeight: 0, overflow: "hidden", [phone]: { gridColumn: 1 } },
    "& .chat": {
      gridColumn: 3,
      gridRow: 1,
      display: "flex",
      flexDirection: "column",
      minWidth: 0,
      minHeight: 0,
      borderLeft: line,
      bgcolor: "background.default",
      [phone]: {
        gridColumn: 1,
        alignSelf: "end",
        zIndex: 2,
        height: SHEET_HEIGHT,
        borderLeft: 0,
        borderTop: line,
        borderRadius: `${radius.xl}px ${radius.xl}px 0 0`,
        boxShadow: shadow.lg,
        overflow: "hidden",
        transition: `height ${motion.base}ms ${motion.easing}`,
        "&[data-collapsed]": { height: SHEET_COLLAPSED_HEIGHT },
      },
    },
    "& .chat-top": {
      display: "flex",
      alignItems: "center",
      gap: 1,
      flex: "none",
      px: 1.75,
      py: 1.25,
      borderBottom: line,
      typography: "body2",
      fontWeight: 500,
      [phone]: { display: "none" },
    },
    "& .handle": {
      display: "none",
      flex: "none",
      width: "100%",
      flexDirection: "column",
      alignItems: "center",
      gap: 0.5,
      pt: 1,
      pb: 0.75,
      borderBottom: line,
      typography: "body2",
      fontWeight: 500,
      [phone]: { display: "flex" },
      "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: -2 },
      "& .bar": { width: 36, height: 4, borderRadius: `${radius.pill}px`, bgcolor: "text.disabled" },
    },
  } as const;
};

/** The person chips above the sample: a single choice, pressed when picked. */
const chipSx = (theme: Theme) => ({
  minHeight: 40,
  px: 1.75,
  py: 1,
  justifyContent: "flex-start",
  textAlign: "left",
  border: `1px solid ${theme.palette.divider}`,
  borderRadius: `${theme.tokens.radius.pill}px`,
  bgcolor: "background.paper",
  color: "text.primary",
  typography: "body2",
  fontWeight: 500,
  transition: `background-color ${theme.tokens.motion.fast}ms, border-color ${theme.tokens.motion.fast}ms`,
  "& span": { color: "text.secondary", fontWeight: 400 },
  "&:hover": { borderColor: "text.secondary" },
  "&[aria-pressed='true']": { bgcolor: "primary.soft", borderColor: theme.palette.primary.line },
  "&.Mui-focusVisible": { outline: `2px solid ${theme.palette.primary.main}`, outlineOffset: 2 },
});

/**
 * The home page's sample session: a recorded run of Curri tailoring a CV for one
 * of three sample people, played in the app's own parts (the chat's turn, the CV
 * view, the Job tab and the Design tab) fed sample data (`sample/`). Nothing is
 * requested from the backend: only the sample's static files are read.
 * The first paint is the run's end, so the page reads the same without JavaScript
 * and under reduced motion. It plays from the start once 35% of the sample is in
 * view, and pauses while none of it is, the tab is hidden or the visitor pauses it.
 * Picking a person plays that person's run, and Replay plays the current one again;
 * under reduced motion both show the run's end. The Design tab switches the template
 * at any time, and once the run ends every line of the CV can be edited.
 */
export default function LiveSample() {
  const t = useTranslations("marketing");
  const common = useTranslations("common");
  const locale = useLocale();
  const theme = useTheme();
  const reduced = usePrefersReducedMotion();
  const phone = useMediaQuery(theme.breakpoints.down("md"));
  const sheetId = useId();
  const [personIndex, setPersonIndex] = useState(0);
  const [picked, setPicked] = useState<string | null>(null);
  const [tab, setTab] = useState("job");
  const [sheetOpen, setSheetOpen] = useState(true);
  /** The run as played so far; null shows the run's end. */
  const [live, setLive] = useState<RunState | null>(null);
  const [end, setEnd] = useState<RunState | null>(null);
  /** 0 plays the run once when it first comes into view; each replay or person pick adds one. */
  const [run, setRun] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [paused, setPaused] = useState(false);
  const pausedRef = useRef(false);
  const appRef = useRef<HTMLDivElement>(null);
  /** Set once the section is within NEAR_MARGIN of the viewport (at once without IntersectionObserver). */
  const [near, setNear] = useState(false);
  // The people are the same ones in every language: the files are found by the id of the one in English.
  const { persona, template, slug, failed, lang } = useSampleFiles(SAMPLE_PEOPLE[personIndex].id, picked, near, locale);
  const people = samplePeople(lang);
  const person = people[personIndex];
  // The user's first message is in the page's language, unless the sample fell back to English.
  const userT = lang === locale ? common : undefined;
  const keywords = useMemo(() => sampleKeywords(samplePeople(lang)[personIndex]), [lang, personIndex]);

  useEffect(() => {
    const app = appRef.current;
    if (!app || typeof IntersectionObserver === "undefined") {
      setNear(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        setNear(true);
        observer.disconnect();
      },
      { rootMargin: NEAR_MARGIN }
    );
    observer.observe(app);
    return () => observer.disconnect();
  }, []);

  // The run's end, for the first paint and reduced motion: its rows are stamped from now.
  useEffect(() => {
    setEnd(persona ? finalState(buildRun(person, persona, userT), Date.now()) : null);
  }, [person, persona, userT]);

  useEffect(() => {
    const app = appRef.current;
    if (!app || !persona) return;
    if (reduced) {
      setLive(null);
      setPlaying(false);
      return;
    }
    // Without IntersectionObserver the sample never starts on its own, and a replay counts as in view.
    let visible = typeof IntersectionObserver === "undefined";
    let started = false;
    const loop = createLoop(() => visible && !pausedRef.current);
    const play = async () => {
      started = true;
      let state = START_STATE;
      setLive(state);
      setPlaying(true);
      let last = Date.now();
      for (const step of buildRun(person, persona, userT)) {
        await loop.wait(step.delay);
        const now = Date.now();
        // The work line's clock must not count the time the run was held.
        const held = now - last - step.delay;
        if (held > HELD_MS) state = shiftTimes(state, held);
        last = now;
        state = applyStep(state, step, now);
        setLive(state);
      }
      setPlaying(false);
    };
    const unwatch = watchVisibility(app, [0, START_SHARE], (next, ratio) => {
      visible = next;
      if (ratio >= START_SHARE && !started) play().catch(ignoreStop);
    });
    if (run > 0) play().catch(ignoreStop);
    return () => {
      unwatch();
      loop.stop();
    };
  }, [reduced, run, person, persona, userT]);

  // The work line's clock stands still while paused: its start moves forward as fast as time passes.
  useEffect(() => {
    if (!paused) return;
    let last = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      const passed = now - last;
      last = now;
      setLive((state) => state && shiftTimes(state, passed));
    }, HOLD_TICK_MS);
    return () => clearInterval(timer);
  }, [paused]);

  const togglePause = () => {
    pausedRef.current = !pausedRef.current;
    setPaused(pausedRef.current);
  };

  /** Starts `index`'s run over, or shows its end under reduced motion. */
  const start = (index: number) => {
    pausedRef.current = false;
    setPaused(false);
    setPersonIndex(index);
    setPicked(null);
    setTab("job");
    setLive(reduced ? null : START_STATE);
    setPlaying(!reduced);
    setRun((current) => current + 1);
  };

  const state = live ?? end ?? BEFORE_FILES;
  // A run that plays starts on the empty page (the first frame) until Curri creates the CV.
  const frame = state.frame ?? (live ? 0 : null);
  const cvName = person.cvName;
  const collapsed = phone && !sheetOpen;

  return (
    <PublicSection id="sample" alt labelledBy="sample-title">
      <SectionHead
        eyebrow={t("landing.sample.eyebrow")}
        title={t("landing.sample.title")}
        titleId="sample-title"
        text={t("landing.sample.text")}
      />
      <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 1.5, mb: 2 }}>
        <Box role="group" aria-label={t("landing.sample.personLabel")} sx={{ display: "flex", flexWrap: "wrap", gap: 1 }}>
          {people.map((sample, index) => (
            <ButtonBase key={sample.id} aria-pressed={index === personIndex} onClick={() => start(index)} sx={chipSx}>
              {sample.name}&nbsp;<span>· {sample.role}</span>
            </ButtonBase>
          ))}
        </Box>
        <Box sx={{ display: "flex", gap: 1 }}>
          <Button
            variant="outlined"
            color="inherit"
            size="small"
            startIcon={paused ? <PlayArrowIcon /> : <PauseIcon />}
            onClick={playing ? togglePause : undefined}
            // Not disabled: the button keeps the focus when the run ends under it.
            aria-disabled={!playing}
            sx={{
              "&[aria-disabled='true']": { color: "action.disabled", borderColor: "action.disabledBackground", cursor: "default" },
              "&[aria-disabled='true']:hover": { bgcolor: "transparent" },
            }}
          >
            {paused ? t("landing.sample.play") : t("landing.sample.pause")}
          </Button>
          <Button variant="outlined" color="inherit" size="small" startIcon={<ReplayIcon />} onClick={() => start(personIndex)}>
            {t("landing.sample.replay")}
          </Button>
        </Box>
      </Box>

      <Box ref={appRef} data-testid="sample-app" data-playing={playing || undefined} data-paused={paused || undefined} sx={appSx}>
        <div className="top">
          <LogoMark size="sm" />
          <span>{t.rich("landing.sample.cvPath", { name: cvName, b: (chunks) => <b>{chunks}</b> })}</span>
        </div>
        <div className="body">
          <div className="inspector">
            <SampleInspector person={person} locale={lang} file={persona} tab={tab} onTab={setTab} scored={state.scored} slug={slug} onTemplate={setPicked} />
          </div>
          <div className="canvas">
            {near ? (
              <SampleCanvas
                key={`${person.id}:${run}`}
                personId={person.id}
                locale={lang}
                persona={persona}
                template={template}
                frame={frame}
                writing={state.writing}
                editable={state.done && !playing}
                keywords={keywords}
              />
            ) : (
              <CanvasPlaceholder />
            )}
          </div>
          <section className="chat" id={sheetId} aria-label={t("landing.sample.chat")} data-collapsed={collapsed || undefined}>
            <div className="chat-top">{t("landing.sample.chat")}</div>
            <ButtonBase className="handle" aria-expanded={sheetOpen} aria-controls={sheetId} onClick={() => setSheetOpen((open) => !open)}>
              <span className="bar" />
              {t("landing.sample.chat")}
            </ButtonBase>
            {near ? <SampleChat state={state} playing={playing && !paused} cvName={cvName} collapsed={collapsed} /> : <ChatPlaceholder />}
          </section>
        </div>
      </Box>

      <Typography variant="body2" sx={{ color: "text.secondary", mt: 1.75 }}>
        {t("landing.sample.note", { model: MODEL_PRICES.claude.label })}{" "}
        <Box component="span" sx={{ color: "text.primary", fontWeight: 500, visibility: playing ? "hidden" : "visible" }}>
          {t("landing.sample.editHint")}
        </Box>
        {failed && ` ${t("landing.sample.loadFailed")}`}
      </Typography>
      <Box component="p" sx={visuallyHidden}>
        {sampleSummary(person, persona?.templates[0]?.name, t, lang)}
      </Box>
    </PublicSection>
  );
}
