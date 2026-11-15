"use client";

import { useRef, useState, type ReactNode } from "react";
import Box from "@mui/material/Box";
import Button from "@mui/material/Button";
import MenuItem from "@mui/material/MenuItem";
import TextField from "@mui/material/TextField";
import Typography from "@mui/material/Typography";
import { useTheme } from "@mui/material/styles";
import AddIcon from "@mui/icons-material/Add";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import { themeRegistry } from "@/styles/theme";
import { useUiStore } from "@/store/uiStore";
import AddToChatButton from "@/components/ui/AddToChatButton";
import EmptyState from "@/components/ui/EmptyState";
import TemplateSheet from "@/components/dashboard/templates/gallery/TemplateSheet";
import { TemplateSkeletons } from "@/components/dashboard/templates/gallery/TemplateGallery";
import EntityCard from "@/components/ui/EntityCard";
import EntityMenu from "@/components/ui/EntityMenu";
import InlineConfirm from "@/components/ui/InlineConfirm";
import InlineEditable from "@/components/ui/InlineEditable";
import Inspector, { InspectorGroup } from "@/components/ui/Inspector";
import MatchRing from "@/components/ui/MatchRing";
import PageHeader from "@/components/ui/PageHeader";
import RequirementChip, { type RequirementStatus } from "@/components/ui/RequirementChip";
import SettingsSection, { SettingRow } from "@/components/ui/SettingsSection";
import SliderRow from "@/components/ui/SliderRow";
import ColorPicker from "@/components/ui/ColorPicker";
import FontPicker from "@/components/ui/FontPicker";
import SelectRow from "@/components/ui/SelectRow";
import StatusDot, { type EntityStatus } from "@/components/ui/StatusDot";
import Suggestion from "@/components/ui/Suggestion";
import SwatchPicker from "@/components/ui/SwatchPicker";
import SwitchRow from "@/components/ui/SwitchRow";
import Toolbar from "@/components/ui/Toolbar";
import ViewMenu, { ToggleChip, ViewSection } from "@/components/ui/ViewMenu";
import CollectionLayout from "@/components/ui/patterns/CollectionLayout";
import DocumentLayout from "@/components/ui/patterns/DocumentLayout";
import DetailPanel, { DetailPanelHeader, DetailSection } from "@/components/ui/patterns/DetailPanel";
import FlowLayout from "@/components/ui/patterns/FlowLayout";
import CompanyTile from "@/components/jobs/CompanyTile";
import WorkspaceLayout from "@/components/ui/patterns/WorkspaceLayout";
import { CostEstimate, CtaBand, DisplayTitle, Eyebrow, FaqList, Lede, Logo, LogoMark, Marquee, PublicContainer, PublicSection, SectionHead } from "@/components/public";

/* Sample data: Maya Patel, the demo user. */
interface SampleCv {
  id: string;
  name: string;
  status: EntityStatus;
  date: string;
  sent: number;
  tags: string[];
}

const CVS: SampleCv[] = [
  { id: "cv-front", name: "Frontend Developer", status: "Finalized", date: "Oct 27", sent: 5, tags: ["Mid level", "react", "general"] },
  { id: "cv-cobal", name: "Cobaltune Media - UI Engineer", status: "Ready", date: "Oct 27", sent: 1, tags: ["Mid level", "design systems"] },
  { id: "cv-sable", name: "Sablewind Games - Full Stack Developer", status: "Draft", date: "Oct 26", sent: 0, tags: ["Mid level", "full stack"] },
  { id: "cv-oak", name: "Oakvane Learning - Junior Frontend Developer", status: "Archived", date: "Oct 20", sent: 1, tags: ["Entry level", "edtech"] },
];

const REQUIREMENTS: { label: string; status: RequirementStatus; note?: string }[] = [
  { label: "React and TypeScript", status: "met" },
  { label: "WCAG 2.1 AA", status: "met" },
  { label: "2+ years of frontend work", status: "partial", note: "you have 1.5" },
  { label: "Build from Figma", status: "met" },
  { label: "Design system experience", status: "missing" },
];

const STATUSES: EntityStatus[] = ["Draft", "Ready", "Finalized", "Archived", "Saved", "Applied", "Interviewing", "Offer", "Closed"];

const cvItem = (cv: SampleCv) => ({ id: `cv-${cv.id}`, type: "cv" as const, label: cv.name, data: { cvId: cv.id, cvName: cv.name } });

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Box component="section" sx={{ display: "flex", flexDirection: "column", gap: 1.5 }}>
      <Typography variant="overline" component="h2" sx={(theme) => ({ fontFamily: theme.tokens.font.mono, color: "text.secondary" })}>
        {title}
      </Typography>
      {children}
    </Box>
  );
}

function Frame({ children, height }: { children: ReactNode; height?: number }) {
  return (
    <Box
      sx={(theme) => ({
        border: 1,
        borderColor: "divider",
        borderRadius: `${theme.tokens.radius.lg}px`,
        overflow: "hidden",
        height,
        bgcolor: "background.default",
      })}
    >
      {children}
    </Box>
  );
}

/** A CV's first page in miniature: lines in place of text. */
function PaperThumb({ scale = 1 }: { scale?: number }) {
  return (
    <Box
      aria-hidden
      sx={(theme) => ({
        width: 140 * scale,
        height: 198 * scale,
        flex: "none",
        p: 1.5 * scale,
        display: "flex",
        flexDirection: "column",
        gap: 0.75 * scale,
        bgcolor: "common.white",
        borderRadius: "2px",
        boxShadow: theme.tokens.shadow.md,
        "& i": { display: "block", height: 4 * scale, borderRadius: "2px", bgcolor: "grey.300" },
      })}
    >
      <i style={{ width: "60%", height: 8 * scale }} />
      <i style={{ width: "40%" }} />
      {Array.from({ length: 9 }, (_, index) => (
        <i key={index} style={{ width: `${90 - ((index * 13) % 30)}%` }} />
      ))}
    </Box>
  );
}

function CvCard({ cv, selected, onSelectedChange }: { cv: SampleCv; selected?: boolean; onSelectedChange?: (value: boolean) => void }) {
  return (
    <EntityCard
      title={cv.name}
      thumbnail={<PaperThumb />}
      onOpen={() => undefined}
      selected={selected}
      onSelectedChange={onSelectedChange}
      actions={<AddToChatButton item={cvItem(cv)} />}
      menu={
        <EntityMenu
          entityName="CV"
          actions={[
            { label: "Open", onClick: () => undefined },
            { label: "Download PDF", onClick: () => undefined },
            { label: "Duplicate", onClick: () => undefined },
            { label: `Applications (${cv.sent})`, onClick: () => undefined },
            { label: cv.status === "Archived" ? "Restore" : "Archive", onClick: () => undefined },
          ]}
          onDelete={() => undefined}
        />
      }
      meta={
        <>
          <StatusDot status={cv.status} />
          <span>{cv.date}</span>
          <span>{cv.sent} sent</span>
        </>
      }
      tags={cv.tags}
    />
  );
}

const SAMPLE_ACCENTS = [
  { value: "#5d6775", name: "Slate" },
  { value: "#1f3a5f", name: "Navy" },
  { value: "#0f6e6e", name: "Teal" },
  { value: "#9b1c1c", name: "Crimson" },
];

/** The controls of an inspector group, as the Design tab uses them: a slider with its field, a colour, a font, a weight, swatches and a switch. */
function ControlRowsSample() {
  const [size, setSize] = useState(11);
  const [accent, setAccent] = useState("#1f3a5f");
  const [font, setFont] = useState("'Lato', sans-serif");
  const [weight, setWeight] = useState("600");
  const [breaks, setBreaks] = useState(false);
  return (
    <Box sx={{ maxWidth: 320 }}>
      <InspectorGroup title="Typography and colors" count={6} defaultOpen>
        <FontPicker label="Body" value={font} onChange={setFont} />
        <SliderRow label="Body size" value={size} min={6} max={48} step={0.5} unit="pt" onChange={setSize} />
        <SelectRow
          label="Headings weight"
          value={weight}
          onChange={setWeight}
          options={["400", "600", "700"].map((value, index) => ({
            value,
            label: ["Regular", "Semibold", "Bold"][index],
            hint: value,
            fontWeight: Number(value),
          }))}
        />
        <ColorPicker
          label="Accent"
          value={accent}
          onChange={setAccent}
          presets={[{ label: "Accents", swatches: SAMPLE_ACCENTS }]}
        />
        <SwatchPicker label="Accent swatches" swatches={SAMPLE_ACCENTS} value={accent} onChange={setAccent} />
        <SwitchRow label="Let entries break across pages" checked={breaks} onChange={setBreaks} />
      </InspectorGroup>
    </Box>
  );
}

/** A Settings panel: two rows, the second confirming in place. */
function SettingsSample() {
  const [confirming, setConfirming] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  return (
    <SettingsSection id="dev-ui-privacy" title="Privacy and data" description="Manage your personal data and account.">
      <Box>
        <SettingRow
          title="Export your data"
          description="Download all your data including profile, CVs, and chat history in JSON format (GDPR compliance)."
          control={
            <Button variant="outlined" size="small">
              Export data
            </Button>
          }
        />
        <SettingRow
          title="Delete account"
          description="Permanently delete your account and all associated data. This action cannot be undone."
          control={
            !confirming && (
              <Button ref={triggerRef} variant="outlined" color="error" size="small" onClick={() => setConfirming(true)}>
                Delete my account
              </Button>
            )
          }
        >
          {confirming && (
            <InlineConfirm
              label="Delete account"
              tone="error"
              onClose={() => setConfirming(false)}
              returnFocusRef={triggerRef}
              actions={
                <>
                  <Button color="error" variant="outlined" size="small" onClick={() => setConfirming(false)}>
                    Delete account
                  </Button>
                  <Button size="small" onClick={() => setConfirming(false)}>
                    Cancel
                  </Button>
                </>
              }
            >
              <Typography variant="body2">This action is permanent and cannot be undone!</Typography>
            </InlineConfirm>
          )}
        </SettingRow>
      </Box>
    </SettingsSection>
  );
}

export default function DevUiGallery() {
  const theme = useTheme();
  const themeId = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("All");
  const [viewQuery, setViewQuery] = useState("");
  const [viewGroup, setViewGroup] = useState("All");
  const [viewSort, setViewSort] = useState("Newest first");
  const [viewPhoto, setViewPhoto] = useState(false);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [tab, setTab] = useState("job");
  const [cvName, setCvName] = useState("Frontend Developer");
  const [summary, setSummary] = useState("I build accessible React interfaces and care about how they feel to use.");
  const [bullet, setBullet] = useState<"pending" | "accepted" | "undone">("pending");
  const [place, setPlace] = useState<"pending" | "accepted" | "undone">("pending");
  const [panelOpen, setPanelOpen] = useState(false);

  const visible = CVS.filter(
    (cv) =>
      (filter === "All" ? cv.status !== "Archived" : cv.status === filter) &&
      `${cv.name} ${cv.tags.join(" ")}`.toLowerCase().includes(query.toLowerCase())
  );
  const toggle = (id: string, value: boolean) =>
    setSelected((current) => {
      const next = new Set(current);
      if (value) next.add(id);
      else next.delete(id);
      return next;
    });

  const swatches: [string, string][] = [
    ["primary.main", theme.palette.primary.main],
    ["primary.soft", theme.palette.primary.soft],
    ["primary.line", theme.palette.primary.line],
    ["primary.text", theme.palette.primary.text],
    ["success.main", theme.palette.success.main],
    ["warning.main", theme.palette.warning.main],
    ["error.main", theme.palette.error.main],
    ["info.main", theme.palette.info.main],
    ["background.default", theme.palette.background.default],
    ["background.paper", theme.palette.background.paper],
    ["background.alternate", theme.palette.background.alternate],
  ];

  return (
    <Box sx={{ maxWidth: 1240, mx: "auto", px: { xs: 2, sm: 3 }, py: 4, display: "flex", flexDirection: "column", gap: 5 }}>
      <PageHeader
        title="Curri UI"
        description="Every shared component and page pattern with sample data. Rules live in docs/DESIGN.md."
        actions={
          <TextField select size="small" label="Theme" value={themeId} onChange={(event) => setTheme(event.target.value)} sx={{ minWidth: 200 }}>
            {themeRegistry.map((entry) => (
              <MenuItem key={entry.id} value={entry.id}>
                {entry.metadata.name} ({entry.metadata.mode})
              </MenuItem>
            ))}
          </TextField>
        }
      />

      <Section title="Tokens">
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))", gap: 1.5 }}>
          {swatches.map(([name, value]) => (
            <Box key={name} sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
              <Box sx={{ width: 28, height: 28, borderRadius: "50%", flex: "none", bgcolor: value, border: 1, borderColor: "divider" }} />
              <Typography variant="caption" sx={{ fontFamily: theme.tokens.font.mono, overflowWrap: "anywhere" }}>
                {name}
              </Typography>
            </Box>
          ))}
        </Box>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap", alignItems: "center" }}>
          <Typography variant="h3" component="span">Display</Typography>
          <Typography>Body text in Geist</Typography>
          <Typography sx={{ fontFamily: theme.tokens.font.mono }}>$4.82</Typography>
          <Typography sx={{ color: "primary.text", fontWeight: 600 }}>Accent text</Typography>
          {(["sm", "md", "lg", "xl"] as const).map((size) => (
            <Box
              key={size}
              sx={{ width: 48, height: 32, display: "grid", placeItems: "center", border: 1, borderColor: "divider", borderRadius: `${theme.tokens.radius[size]}px`, boxShadow: theme.tokens.shadow.sm, typography: "caption" }}
            >
              {size}
            </Box>
          ))}
        </Box>
      </Section>

      <Section title="PageHeader">
        <PageHeader
          title="CVs"
          description="Every CV you made, with the job it was for and where you sent it."
          actions={
            <Button variant="contained" startIcon={<AddIcon />}>
              New CV
            </Button>
          }
        />
      </Section>

      <Section title="Toolbar">
        <Toolbar
          search={{ value: query, onChange: setQuery, onClear: () => setQuery(""), label: "Search CVs", placeholder: "Search by name, job title or tag" }}
          filters={{
            label: "Status",
            value: filter,
            onChange: setFilter,
            options: ["All", "Draft", "Ready", "Finalized", "Archived"].map((value) => ({ value, label: value })),
          }}
        />
      </Section>

      <Section title="ViewMenu, ViewSection, ToggleChip">
        <Toolbar
          search={{ value: viewQuery, onChange: setViewQuery, onClear: () => setViewQuery(""), label: "Search templates", placeholder: "Search templates" }}
          filters={{
            label: "Group",
            value: viewGroup,
            onChange: setViewGroup,
            options: ["All", "Yours", "ATS-friendly", "Modern"].map((value) => ({ value, label: value })),
          }}
        >
          <ViewMenu activeCount={viewPhoto ? 1 : 0} onClear={() => setViewPhoto(false)}>
            <ViewSection title="Sort by">
              {["Newest first", "Oldest first", "A to Z"].map((label) => (
                <ToggleChip key={label} label={label} selected={label === viewSort} onClick={() => setViewSort(label)} />
              ))}
            </ViewSection>
            <ViewSection title="Filters">
              <ToggleChip label="Has a photo spot" selected={viewPhoto} onClick={() => setViewPhoto((value) => !value)} />
            </ViewSection>
          </ViewMenu>
        </Toolbar>
      </Section>

      <Section title="EntityCard, EntityMenu, AddToChatButton, StatusDot">
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(230px, 100%), 1fr))", gap: 2 }}>
          {CVS.slice(0, 3).map((cv) => (
            <CvCard key={cv.id} cv={cv} />
          ))}
        </Box>
        <Box sx={{ display: "flex", gap: 2, flexWrap: "wrap" }}>
          {STATUSES.map((status) => (
            <StatusDot key={status} status={status} />
          ))}
        </Box>
      </Section>

      <Section title="EntityCard thumbnailSize medium, TemplateSheet, TemplateSkeletons">
        <Box sx={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(min(270px, 100%), 1fr))", gap: 2 }}>
          <EntityCard
            title="Classic Professional"
            thumbnailSize="medium"
            thumbnail={
              <Box sx={(theme) => ({ width: 232, flex: "none", boxShadow: theme.tokens.shadow.md })}>
                <TemplateSheet src={undefined} />
              </Box>
            }
            onOpen={() => undefined}
            meta={<span>A traditional single-column CV with refined serif type.</span>}
            tags={["Photo", "Classic", "Simple", "Professional"]}
            maxTags={3}
          />
          <TemplateSkeletons count={1} />
        </Box>
        <Typography variant="caption" sx={{ color: "text.secondary" }}>
          The medium card (322px preview area) is the Templates page. TemplateSheet is one page on paper, blank without an image, with no spinner. The
          gallery, its large preview and Browse all read the templates API, so they show on the Templates page.
        </Typography>
      </Section>

      <Section title="MatchRing and RequirementChip">
        <Box sx={{ display: "flex", gap: 2, alignItems: "flex-start", flexWrap: "wrap" }}>
          <MatchRing score={86} />
          <MatchRing score={64} />
          <MatchRing score={38} />
          <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75, flex: "1 1 280px" }}>
            {REQUIREMENTS.map((requirement) => (
              <RequirementChip key={requirement.label} {...requirement} />
            ))}
          </Box>
        </Box>
      </Section>

      <Section title="InlineEditable and Suggestion">
        <InlineEditable label="CV name" value={cvName} onSave={setCvName} variant="h5" />
        <InlineEditable label="Summary" value={summary} onSave={setSummary} multiline variant="body2" />
        {bullet === "pending" ? (
          <Suggestion
            before="Worked on the patient portal's accessibility."
            after="Raised the patient portal to WCAG 2.1 AA across 40 screens."
            reason="Curri suggests leading with the result"
            onAccept={() => setBullet("accepted")}
            onUndo={() => setBullet("undone")}
          />
        ) : (
          <Typography variant="body2" sx={{ color: "text.secondary" }}>
            {bullet === "accepted" ? "Accepted." : "Undone."}{" "}
            <Button size="small" onClick={() => setBullet("pending")}>
              Show again
            </Button>
          </Typography>
        )}
        <Typography variant="body2" sx={{ color: "text.secondary" }}>
          Location:{" "}
          {place === "pending" ? (
            <Suggestion
              variant="inline"
              before="Brooklyn, NY"
              after="New York, NY"
              reason="Suggested by Curri · Location"
              onAccept={() => setPlace("accepted")}
              onUndo={() => setPlace("undone")}
            />
          ) : (
            <>
              {place === "accepted" ? "New York, NY" : "Brooklyn, NY"}{" "}
              <Button size="small" onClick={() => setPlace("pending")}>
                Show again
              </Button>
            </>
          )}
        </Typography>
      </Section>

      <Section title="EmptyState">
        <Frame>
          <EmptyState
            icon={<DescriptionOutlinedIcon />}
            title="No CVs yet"
            description="Paste a job posting and Curri tailors your first CV from your profile."
            action={{ label: "New CV", onClick: () => undefined }}
          />
        </Frame>
      </Section>

      <Section title="SettingsSection, SettingRow, InlineConfirm">
        <SettingsSample />
      </Section>

      <Section title="SliderRow, SelectRow, FontPicker, ColorPicker, SwatchPicker, SwitchRow">
        <ControlRowsSample />
      </Section>

      <Section title="Public site: PublicSection, SectionHead, DisplayTitle, Eyebrow, Lede, FaqList, CtaBand, Logo, Marquee, Segmented, CostEstimate">
        <Frame>
          <PublicContainer sx={{ display: "flex", alignItems: "center", gap: 2, py: 2 }}>
            <Logo />
            <LogoMark size="sm" />
            <Eyebrow>Eyebrow</Eyebrow>
          </PublicContainer>
          <PublicSection labelledBy="dev-ui-public-title" sx={{ py: 4 }}>
            <Box sx={{ display: "flex", flexDirection: "column", gap: 2, maxWidth: "44rem", mb: 4 }}>
              <DisplayTitle level={2} id="dev-ui-public-title" eyebrow="Pricing">
                Pay for the CVs you make.
              </DisplayTitle>
              <Lede>Every account gets every feature. You buy credits, and each CV uses some of them.</Lede>
            </Box>
            <Box sx={{ maxWidth: 440 }}>
              <CostEstimate />
            </Box>
          </PublicSection>
          <PublicSection alt labelledBy="dev-ui-public-faq" sx={{ py: 4 }}>
            <SectionHead eyebrow="FAQ" title="Questions people ask first." titleId="dev-ui-public-faq" text="Short answers." />
            <FaqList
              items={[
                { question: "Do I need a subscription?", answer: "No. One-time credits never expire." },
                { question: "Can I edit the CV myself?", answer: "Yes. Edit any section directly." },
              ]}
              defaultOpen={0}
            />
          </PublicSection>
          <PublicSection bleed labelledBy="dev-ui-public-marquee" sx={{ py: 4 }}>
            <PublicContainer>
              <SectionHead eyebrow="Marquee" title="An endless row of cards." titleId="dev-ui-public-marquee" sx={{ mb: 0 }} />
            </PublicContainer>
            <Marquee id="dev-ui-marquee" label="Sample cards" paused={false} duration={40}>
              {() =>
                ["Classic", "Modern", "Creative", "Compact", "Photo", "Plain"].map((name) => (
                  <Box
                    key={name}
                    sx={(theme) => ({
                      width: 160,
                      flex: "none",
                      p: 2,
                      bgcolor: "background.paper",
                      border: `1px solid ${theme.palette.divider}`,
                      borderRadius: `${theme.tokens.radius.lg}px`,
                    })}
                  >
                    <Typography variant="body2">{name}</Typography>
                  </Box>
                ))
              }
            </Marquee>
          </PublicSection>
          <CtaBand title="Your next application, tailored." titleId="dev-ui-public-cta" buttonLabel="Start free" href="#" micro="No subscription needed" />
        </Frame>
      </Section>

      <Section title="CollectionLayout">
        <Frame>
          <CollectionLayout
            header={<PageHeader title="CVs" description="Every CV you made, with the job it was for and where you sent it." />}
            toolbar={
              <Toolbar
                search={{ value: query, onChange: setQuery, label: "Search CVs in the collection", placeholder: "Search by name, job title or tag" }}
                filters={{
                  label: "Collection status",
                  value: filter,
                  onChange: setFilter,
                  options: ["All", "Draft", "Ready", "Finalized", "Archived"].map((value) => ({ value, label: value })),
                }}
              />
            }
            selectedCount={selected.size}
            bulkActions={
              <>
                <Button size="small" color="inherit">Add tag</Button>
                <Button size="small" color="inherit">Archive</Button>
                <Button size="small" color="inherit">Delete</Button>
                <Button size="small" color="inherit" onClick={() => setSelected(new Set())}>Clear</Button>
              </>
            }
          >
            {visible.length > 0 ? (
              visible.map((cv) => (
                <CvCard key={cv.id} cv={cv} selected={selected.has(cv.id)} onSelectedChange={(value) => toggle(cv.id, value)} />
              ))
            ) : (
              <Box sx={{ gridColumn: "1 / -1" }}>
                <EmptyState icon={<DescriptionOutlinedIcon />} title="No CVs match" description="Try another search or status." />
              </Box>
            )}
          </CollectionLayout>
        </Frame>
      </Section>

      <Section title="WorkspaceLayout and Inspector">
        <Frame height={560}>
          <WorkspaceLayout
            inspector={
              <Inspector
                label="CV inspector"
                value={tab}
                onChange={setTab}
                tabs={[
                  { value: "job", label: "Job" },
                  { value: "design", label: "Design" },
                  { value: "outline", label: "Outline" },
                ]}
              >
                {tab === "job" && (
                  <>
                    <Box sx={{ display: "flex", gap: 1.5, alignItems: "flex-start" }}>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Typography variant="body2" sx={{ fontWeight: 600 }}>Bloom Health Tech</Typography>
                        <Typography variant="h6" component="p" sx={{ fontFamily: theme.tokens.font.display }}>
                          Junior Frontend Engineer
                        </Typography>
                        <Typography variant="caption" sx={{ color: "text.secondary" }}>Remote (US) · Full time</Typography>
                      </Box>
                      <MatchRing score={86} />
                    </Box>
                    <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.75 }}>
                      {REQUIREMENTS.map((requirement) => (
                        <RequirementChip key={requirement.label} {...requirement} />
                      ))}
                    </Box>
                  </>
                )}
                {tab === "design" && (
                  <>
                    <InspectorGroup title="Template" defaultOpen>
                      <Typography variant="body2">Classic</Typography>
                    </InspectorGroup>
                    <InspectorGroup title="Typography" count={6}>
                      <Typography variant="body2">Body font, size, line height.</Typography>
                    </InspectorGroup>
                    <InspectorGroup title="Colors" count={4}>
                      <Typography variant="body2">Accent, headings, rules.</Typography>
                    </InspectorGroup>
                  </>
                )}
                {tab === "outline" && <Typography variant="body2">Summary, Experience, Projects, Skills, Education.</Typography>}
              </Inspector>
            }
            toolbar={
              <>
                <Typography variant="caption" sx={{ fontFamily: theme.tokens.font.mono, color: "text.secondary" }}>1 page</Typography>
                <Box sx={{ flex: 1 }} />
                <AddToChatButton item={cvItem(CVS[0])} />
                <Button size="small" variant="contained">Finalize and PDF</Button>
              </>
            }
          >
            <Box sx={{ display: "flex", justifyContent: "center" }}>
              <PaperThumb scale={2.4} />
            </Box>
          </WorkspaceLayout>
        </Frame>
      </Section>

      <Section title="DocumentLayout">
        <Frame>
          <DocumentLayout
            header={<PageHeader title="Your profile" description="Everything Curri knows about your work. Every CV is written from it." />}
            outline={[
              { id: "dev-ui-experience", label: "Experience", count: 2 },
              { id: "dev-ui-projects", label: "Projects", count: 1 },
              { id: "dev-ui-skills", label: "Skills", count: 12 },
            ]}
          >
            <Box component="section" id="dev-ui-experience" tabIndex={-1} sx={{ display: "flex", flexDirection: "column", gap: 1, scrollMarginTop: 16 }}>
              <Typography variant="h5" component="h2" data-section-heading sx={{ fontFamily: theme.tokens.font.display }}>Experience</Typography>
              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <InlineEditable label="Role" value="Frontend Developer at Bloom Health Tech" onSave={() => undefined} variant="body1" />
                </Box>
                <AddToChatButton item={{ id: "profile-exp-1", type: "profile", label: "Frontend Developer at Bloom Health Tech", data: { itemId: "exp-1" } }} />
                <EntityMenu entityName="entry" actions={[{ label: "Improve with Curri", icon: <AutoAwesomeOutlinedIcon fontSize="small" />, onClick: () => undefined }, { label: "History", onClick: () => undefined }]} onDelete={() => undefined} />
              </Box>
            </Box>
            {/* Tall enough to scroll: an outline link scrolls smoothly to its section and lights its heading. */}
            <Box component="section" id="dev-ui-projects" tabIndex={-1} sx={{ minHeight: 240, scrollMarginTop: 16 }}>
              <Typography variant="h5" component="h2" data-section-heading sx={{ fontFamily: theme.tokens.font.display }}>Projects</Typography>
            </Box>
            <Box component="section" id="dev-ui-skills" tabIndex={-1} sx={{ minHeight: 240, scrollMarginTop: 16 }}>
              <Typography variant="h5" component="h2" data-section-heading sx={{ fontFamily: theme.tokens.font.display }}>Skills</Typography>
            </Box>
          </DocumentLayout>
        </Frame>
      </Section>

      <Section title="DetailPanel, DetailSection, CompanyTile">
        <Box sx={{ display: "flex", gap: 1.25, alignItems: "center", flexWrap: "wrap" }}>
          <Button variant="outlined" onClick={() => setPanelOpen(true)}>Open a detail panel</Button>
          <CompanyTile name="Stripe" />
          <CompanyTile name="Linear" size={32} />
        </Box>
        <DetailPanel
          open={panelOpen}
          onClose={() => setPanelOpen(false)}
          labelledBy="dev-ui-detail-panel-title"
          header={
            <DetailPanelHeader
              titleId="dev-ui-detail-panel-title"
              title="Frontend Engineer"
              subtitle="Cobaltune Media"
              tile={<CompanyTile name="Cobaltune Media" />}
              closeLabel="Close the detail panel"
              onClose={() => setPanelOpen(false)}
            />
          }
          actions={
            <Box sx={{ display: "flex", gap: 1, flexWrap: "wrap" }}>
              <Button variant="contained">Tailor a CV</Button>
              <Button variant="outlined" color="inherit">Save</Button>
            </Box>
          }
        >
          <DetailSection title="About the role">
            <Typography variant="body2">
              Build the design system and the screens on top of it, with a small team that ships every week.
            </Typography>
          </DetailSection>
          <DetailSection title="What they ask for" aside={<Button size="small" color="inherit">Edit</Button>}>
            <Typography variant="body2">React and TypeScript, accessibility work, and a feel for how an interface moves.</Typography>
          </DetailSection>
        </DetailPanel>
      </Section>

      <Section title="FlowLayout">
        <Frame>
          <FlowLayout
            header={<PageHeader title="New CV" description="Paste any job posting. Curri scores it against your profile, then tailors a CV." />}
          >
            <TextField multiline minRows={5} label="Job posting" placeholder="Paste the job posting here, or a link to it" />
            <Box sx={{ display: "flex", gap: 1.25, alignItems: "center", flexWrap: "wrap" }}>
              <Button variant="contained" startIcon={<AutoAwesomeOutlinedIcon />}>Score job</Button>
              <Typography variant="body2" sx={{ color: "text.secondary" }}>Uses 1 of your 25 free scores</Typography>
            </Box>
          </FlowLayout>
        </Frame>
      </Section>
    </Box>
  );
}
