# Frontend Scripts

## SEO Keyword Checker

Analyzes your pages to ensure metadata keywords actually appear in the page content.

### Usage

```bash
# Make sure your dev server is running first
npm run dev

# In another terminal, run the checker
npm run seo-check

# Check a specific page
npm run seo-check -- --url=/pricing
npm run seo-check -- --url=/features/resume-builder
```

### What It Checks

- ✅ Are metadata keywords present in page content?
- ✅ How many times does each keyword appear?
- ✅ Are keywords in the title tag?
- ✅ Are keywords in H1 headings?
- ✅ Are keywords in H2 headings?

### Scoring

- **80-100**: Excellent SEO optimization
- **60-79**: Good, but could be improved
- **0-59**: Needs attention

### Output

The script provides:
- Individual page reports with keyword analysis
- Recommendations for missing or weak keywords
- Overall summary with average score
- Color-coded results for easy scanning

### Tips

- Keywords should appear naturally in your content (not stuffed)
- Aim for 2-5 mentions of each keyword
- Include important keywords in H1 or H2 headings
- Make sure title and content match

### Example Output

```
📄 Home (/)
================================================================================

Meta Information:
  Title: AI Resume Builder | Create ATS-Friendly Professional Resumes | Curri
  Description: Create job-winning resumes in minutes with AI...
  Keywords: 15 defined

SEO Score: 85/100

Keyword Analysis:
  Keyword                             Content    Count    Title    H1      H2
  --------------------------------------------------------------------------------
  AI resume builder                   ✓          5        ✓        ✓       ✓
  resume builder                      ✓          8        ✓        ✓       ✓
  ATS resume builder                  ✓          3        ✓        ✗       ✓

Recommendations:
  💡 Consider adding to headings: career tools
```
