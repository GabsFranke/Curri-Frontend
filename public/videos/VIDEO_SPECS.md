# Video Specifications

This document contains the dimensions and details for all demo videos in the `/public/videos` folder.

## Folder Structure

```
/public/videos/
├── full-workflow/                    # Complete workflows and montages
│   ├── cv-generation-1.mp4          # Original full CV generation (1920px, 3:21)
│   ├── cv-generation-short.mp4      # Hero section clip (1920px, 15s)
│   ├── cv-generation-montage.mp4    # How It Works montage (1920px, 37s)
│   ├── profile-import-1.mp4         # Original full profile import (1920px, 6+ min)
│   └── profile-import-montage.mp4   # How It Works montage (1920px, 47s)
├── agentic-features/                 # AI-powered chat features (518px)
│   ├── profile-domain/              # Profile building features
│   │   ├── facts-1.mp4              # Fact extraction
│   │   └── enhanced-content-1.mp4   # Content enhancement
│   └── application-domain/          # CV generation features
│       ├── job-analysis-1.mp4       # Job description analysis
│       └── tailored-content-1.mp4   # Content tailoring
└── non-agentic-features/            # Direct editing features (1400px)
    ├── apply-template.mp4
    ├── inline-edit-1.mp4
    └── style-editor-template-1.mp4
```

## Video List

### Full Workflow Videos (`/full-workflow/`)
| Filename | Dimensions | Aspect Ratio | Duration | Size | Feature |
|----------|------------|--------------|----------|------|---------|
| `cv-generation-1.mp4` | 1920 x 1016 | ~1.89:1 | 3:21 | 19.15 MB | Original full CV generation |
| `cv-generation-short.mp4` | 1920 x 1016 | ~1.89:1 | 15s | 0.72 MB | Hero section highlight |
| `cv-generation-montage.mp4` | 1920 x 1016 | ~1.89:1 | 37s | 2.09 MB | How It Works montage |
| `profile-import-1.mp4` | 1920 x 1016 | ~1.89:1 | 6+ min | 19.99 MB | Original full profile import |
| `profile-import-montage.mp4` | 1920 x 1016 | ~1.89:1 | 47s | 2.24 MB | How It Works montage |

### Agentic Features Videos (`/agentic-features/`)

#### Profile Domain (`/agentic-features/profile-domain/`)
| Filename | Dimensions | Aspect Ratio | Duration | Size | Feature |
|----------|------------|--------------|----------|------|---------|
| `facts-1.mp4` | 518 x 856 | ~0.61:1 | Short | 1.06 MB | Fact extraction from conversation |
| `enhanced-content-1.mp4` | 518 x 856 | ~0.61:1 | Short | 1.73 MB | AI content enhancement |

#### Application Domain (`/agentic-features/application-domain/`)
| Filename | Dimensions | Aspect Ratio | Duration | Size | Feature |
|----------|------------|--------------|----------|------|---------|
| `job-analysis-1.mp4` | 518 x 856 | ~0.61:1 | Short | 1.04 MB | Job description analysis |
| `tailored-content-1.mp4` | 518 x 856 | ~0.61:1 | Short | 1.28 MB | Content tailoring for job |

### Non-Agentic Features Videos (`/non-agentic-features/`)
| Filename | Dimensions | Aspect Ratio | Duration | Size | Feature |
|----------|------------|--------------|----------|------|---------|
| `apply-template.mp4` | 1400 x 1018 | ~1.38:1 | Short | 6.21 MB | CV template swapping |
| `inline-edit-1.mp4` | 1400 x 1016 | ~1.38:1 | Short | 0.76 MB | Inline editing cv |
| `style-editor-template-1.mp4` | 1400 x 1016 | ~1.38:1 | Short | 1.62 MB | Style editor in action |

## Usage by Category

### Full Workflow Videos (1920px)
**Usage**: Hero section and How It Works section
- **Original files** (`cv-generation-1.mp4`, `profile-import-1.mp4`): Archive/reference only
- **Short clip** (`cv-generation-short.mp4`): Hero section (15s, 0.72 MB)
- **Montages** (`*-montage.mp4`): How It Works section (37-47s, ~2 MB each)
- Max-width: 800-900px, centered
- All montages are optimized cuts showing key moments without waiting time

### Agentic Features Videos (518px)
**Usage**: Key Features section with tabs
- **New dimensions**: 518 x 856 (taller than previous 518 x 752)
- **Organized by domain**:
  - Profile domain: Building and enhancing profile content
  - Application domain: Analyzing jobs and tailoring CVs
- Fixed max-width: 450px in tabs
- Shows AI-powered chat interactions
- Border radius applied for polish

### Non-Agentic Features Videos (1400px)
**Usage**: Key Features section (Editing Tools subsection)
- Max-width: 800px, centered
- Shows direct manipulation features
- Best for demonstrating editing and customization

## Design Guidelines

### Video Behavior
- All videos autoplay, loop, and are muted (GIF-like behavior)
- Use `playsInline` attribute for mobile compatibility

### Layout Patterns

**For 1920px videos (Full Workflow):**
- Resize to max-width: 900-1000px
- Center in container
- Add subtle shadow/border for definition
- Consider trimming to 30-60 second highlights

**For 520px videos (Agentic Chat):**
```
┌──────────────────────────────────────┐
│  Description Text    │  Chat Video   │
│  (flexible width)    │  (520px)      │
└──────────────────────────────────────┘
```
- Fixed 520px width for video (matches actual chat panel)
- Text takes remaining space
- Align center vertically

**For 1400px videos (Non-Agentic):**
- Max-width: 800-900px
- Center in container
- Can be full-width on mobile

## Action Items

- [ ] Trim 1920px videos to 30-60 second highlights for hero section
- [ ] Consider creating shorter clips from long workflow videos
- [ ] Test autoplay behavior across browsers
- [ ] Optimize video file sizes for web delivery

## Proposed Landing Page Structure

### **Hero Section**
- **Video**: `/videos/full-workflow/cv-generation-1.mp4` (needs trimming to 60 seconds)
- **Layout**: Centered, max-width 900px, with shadow
- **Position**: Below headline and CTA buttons
- **Trim Focus**: Show job description input → AI generating → beautiful CV result

---

### **How It Works Section** (3 Steps)

**Step 1: Import or Build Your Profile**
- **Layout**: Split (text left, video right)
- **Video**: `/videos/full-workflow/profile-import-1.mp4` (shown at 600px width)
- **Note**: Long video (4-6 min) - consider trimming to 60-90 seconds
- **Trim Focus**: Resume upload → AI extraction → Profile populated

**Step 2: Generate Job-Specific CVs**
- **Layout**: Split (text left, video right)
- **Video**: `/videos/agentic-features/tailored-content-1.mp4`
- **Width**: 520px (chat panel)
- **Shows**: AI analyzing job and tailoring content

**Step 3: Download & Apply**
- **Layout**: Centered
- **Video**: `/videos/non-agentic-features/style-editor-template-1.mp4`
- **Width**: Max 800px
- **Shows**: Template customization and styling
- **Future**: Could add download/PDF generation clip

---

### **Key Features Section**

#### **3A. AI-Powered Features** (4 features in 2x2 grid)

**Feature 1: Smart Fact Extraction**
- **Video**: `/videos/agentic-features/facts-1.mp4` (520px in card)
- **Shows**: AI extracting skills, technologies, achievements from conversation

**Feature 2: Intelligent Content Enhancement**
- **Video**: `/videos/agentic-features/facts-2.mp4` (520px in card)
- **Shows**: AI improving descriptions and highlighting value

**Feature 3: Job Description Analysis**
- **Video**: `/videos/agentic-features/tailored-content-1.mp4` (520px in card)
- **Shows**: AI parsing job requirements and identifying keywords

**Feature 4: Strategic Content Tailoring**
- **Video**: `/videos/agentic-features/tailored-content-2.mp4` (520px in card)
- **Shows**: AI reframing experiences to match job requirements

#### **3B. Powerful Editing Tools** (3 features, stacked)

**Feature 1: Professional Templates**
- **Video**: `/videos/non-agentic-features/apply-template.mp4` (800px centered)
- **Shows**: Template selection and application

**Feature 2: Visual Style Editor**
- **Video**: `/videos/non-agentic-features/style-editor-template-1.mp4` (800px centered)
- **Shows**: Color, font, and spacing customization

**Feature 3: Inline Editing**
- **Video**: `/videos/non-agentic-features/inline-edit-1.mp4` (800px centered)
- **Shows**: Direct content editing

---

### **Pricing Teaser Section**
- Keep existing section

### **Final CTA Section**
- Keep existing section

## Proposed Features Page Structure

### **Section 1: AI-Powered Features** (Agentic)
- Grid layout with chat videos
- Each video in a card at 520px width
- 2-column layout on desktop, 1-column on mobile
- Videos: All from `/agentic-features/`

### **Section 2: Editing & Customization** (Non-Agentic)
- Larger centered videos
- Each feature gets its own section
- Videos: All from `/non-agentic-features/`

### **Section 3: Complete Workflows** (Optional)
- Trimmed versions of the 1920px videos
- Show end-to-end processes
- Videos: From `/full-workflow/` (trimmed)


---

## Videos Needed for Optimal Landing Page

### **High Priority:**

1. **Hero Video Trim** (30-60 seconds)
   - Source: `cv-generation-1.mp4`
   - Focus: Job description input → AI processing → Beautiful CV result
   - Purpose: Immediate impact in hero section

2. **Profile Import Trim** (60-90 seconds)
   - Source: `profile-import-1.mp4`
   - Focus: Resume upload → AI extraction → Profile sections populated
   - Purpose: Step 1 of "How It Works"

### **Medium Priority:**

3. **Download/PDF Generation Flow** (30-45 seconds)
   - New video needed
   - Show: Template preview → Generate PDF button → Loading → Download
   - Purpose: Complete the "Download & Apply" step

4. **Template Showcase** (20-30 seconds)
   - New video needed
   - Show: Same content in 4-5 different templates with smooth transitions
   - Purpose: Highlight template variety

### **Low Priority (Can Use Placeholders):**

5. **Before/After Content Comparison** (15-20 seconds)
   - New video needed
   - Show: Generic bullet point → AI-enhanced version side-by-side
   - Purpose: Demonstrate AI improvement visually

6. **CV Management Interface** (20-30 seconds)
   - New video needed
   - Show: List of CVs, filtering, favoriting, organizing
   - Purpose: Show organization capabilities

---

## Current Video Usage Summary

### **Currently Used:**
- ✅ `cv-generation-1.mp4` - Hero section (needs trim)
- ✅ `profile-import-1.mp4` - How It Works Step 1 (needs trim)
- ✅ `tailored-content-1.mp4` - How It Works Step 2 + Feature 3
- ✅ `facts-1.mp4` - Feature 1
- ✅ `facts-2.mp4` - Feature 2
- ✅ `tailored-content-2.mp4` - Feature 4
- ✅ `apply-template.mp4` - Feature 5
- ✅ `style-editor-template-1.mp4` - How It Works Step 3 + Feature 6
- ✅ `inline-edit-1.mp4` - Feature 7

### **Not Currently Used:**
- ⚠️ None - All videos are utilized!

---

## Video Optimization Notes

### **File Size Optimization:**
- Consider compressing videos for web delivery
- Target: < 5MB for chat videos (520px), < 15MB for feature videos (1400px)
- Use H.264 codec for broad compatibility
- Consider WebM format as alternative for modern browsers

### **Loading Strategy:**
- Hero video: Preload metadata (critical for first impression)
- How It Works videos: Lazy load with poster images
- Feature videos: Lazy load with poster images (load on scroll)
- All videos have poster images extracted at 1-second mark

### **Accessibility:**
- Add captions/subtitles for all videos (especially important for agentic features)
- Ensure videos work without sound (they're muted by default)
- Provide text alternatives describing what each video shows
