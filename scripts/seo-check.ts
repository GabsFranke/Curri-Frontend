#!/usr/bin/env ts-node

/**
 * SEO Keyword Checker
 * 
 * Analyzes pages to ensure metadata keywords appear in actual page content.
 * Run with: npm run seo-check
 * 
 * Usage:
 *   npm run seo-check                    # Check all pages
 *   npm run seo-check -- --url=/pricing  # Check specific page
 */

import puppeteer from 'puppeteer';

interface PageConfig {
  url: string;
  name: string;
  metadataPath: string;
}

interface KeywordAnalysis {
  keyword: string;
  inContent: boolean;
  count: number;
  inTitle: boolean;
  inH1: boolean;
  inH2: boolean;
}

interface PageReport {
  url: string;
  name: string;
  title: string;
  description: string;
  keywords: string[];
  analysis: KeywordAnalysis[];
  score: number;
  recommendations: string[];
}

const PAGES_TO_CHECK: PageConfig[] = [
  { url: '/', name: 'Home', metadataPath: 'app/[locale]/page.tsx' },
  { url: '/features', name: 'Features', metadataPath: 'app/[locale]/features/page.tsx' },
  { url: '/features/resume-builder', name: 'Resume Builder', metadataPath: 'app/[locale]/features/resume-builder/page.tsx' },
  { url: '/features/career-coaching', name: 'Career Coaching', metadataPath: 'app/[locale]/features/career-coaching/page.tsx' },
  { url: '/features/ats-optimization', name: 'ATS Optimization', metadataPath: 'app/[locale]/features/ats-optimization/page.tsx' },
  { url: '/templates', name: 'Templates', metadataPath: 'app/[locale]/templates/page.tsx' },
  { url: '/pricing', name: 'Pricing', metadataPath: 'app/[locale]/pricing/page.tsx' },
];

const BASE_URL = process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000';

// Color codes for terminal output
const colors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

function colorize(text: string, color: keyof typeof colors): string {
  return `${colors[color]}${text}${colors.reset}`;
}

async function fetchPage(url: string): Promise<{ html: string; renderedContent: { text: string; h1s: string[]; h2s: string[] } }> {
  const fullUrl = `${BASE_URL}${url}`;
  console.log(`  Fetching: ${fullUrl}`);
  
  const browser = await puppeteer.launch({ headless: true });
  
  try {
    const page = await browser.newPage();
    await page.goto(fullUrl, { waitUntil: 'networkidle0', timeout: 30000 });
    
    // Get the HTML for metadata extraction
    const html = await page.content();
    
    // Extract rendered content using page.evaluate
    const renderedContent = await page.evaluate(() => {
      // Get all text content from body
      const bodyText = document.body.innerText.toLowerCase();
      
      // Get H1 tags
      const h1Elements = Array.from(document.querySelectorAll('h1'));
      const h1s = h1Elements.map(el => el.innerText.toLowerCase());
      
      // Get H2 tags
      const h2Elements = Array.from(document.querySelectorAll('h2'));
      const h2s = h2Elements.map(el => el.innerText.toLowerCase());
      
      return {
        text: bodyText.replace(/\s+/g, ' ').trim(),
        h1s,
        h2s
      };
    });
    
    return { html, renderedContent };
  } finally {
    await browser.close();
  }
}

function extractMetadata(html: string): { title: string; description: string; keywords: string[] } {
  // Simple regex-based extraction since we just need meta tags
  const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
  const title = titleMatch ? titleMatch[1] : '';
  
  const descMatch = html.match(/<meta\s+name=["']description["']\s+content=["']([^"']+)["']/i);
  const description = descMatch ? descMatch[1] : '';
  
  const keywordsMatch = html.match(/<meta\s+name=["']keywords["']\s+content=["']([^"']+)["']/i);
  const keywordsContent = keywordsMatch ? keywordsMatch[1] : '';
  const keywords = keywordsContent
    .split(',')
    .map(k => k.trim())
    .filter(k => k.length > 0);
  
  return { title, description, keywords };
}

function analyzeKeyword(keyword: string, content: { text: string; h1s: string[]; h2s: string[] }, title: string): KeywordAnalysis {
  const lowerKeyword = keyword.toLowerCase();
  const regex = new RegExp(lowerKeyword.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
  
  const matches = content.text.match(regex);
  const count = matches ? matches.length : 0;
  
  return {
    keyword,
    inContent: count > 0,
    count,
    inTitle: title.toLowerCase().includes(lowerKeyword),
    inH1: content.h1s.some(h1 => h1.includes(lowerKeyword)),
    inH2: content.h2s.some(h2 => h2.includes(lowerKeyword)),
  };
}

function generateRecommendations(analysis: KeywordAnalysis[]): string[] {
  const recommendations: string[] = [];
  
  const missingKeywords = analysis.filter(a => !a.inContent);
  const weakKeywords = analysis.filter(a => a.inContent && a.count < 2);
  const notInHeadings = analysis.filter(a => a.inContent && !a.inH1 && !a.inH2);
  
  if (missingKeywords.length > 0) {
    recommendations.push(`❌ Missing keywords: ${missingKeywords.map(a => a.keyword).join(', ')}`);
  }
  
  if (weakKeywords.length > 0) {
    recommendations.push(`⚠️  Weak presence (< 2 mentions): ${weakKeywords.map(a => a.keyword).join(', ')}`);
  }
  
  if (notInHeadings.length > 0) {
    recommendations.push(`💡 Consider adding to headings: ${notInHeadings.map(a => a.keyword).join(', ')}`);
  }
  
  return recommendations;
}

function calculateScore(analysis: KeywordAnalysis[]): number {
  if (analysis.length === 0) return 100;
  
  let score = 0;
  const maxScore = analysis.length * 100;
  
  for (const item of analysis) {
    if (item.inContent) score += 40;
    if (item.count >= 2) score += 20;
    if (item.inTitle) score += 20;
    if (item.inH1) score += 15;
    if (item.inH2) score += 5;
  }
  
  return Math.round((score / maxScore) * 100);
}

async function analyzePage(config: PageConfig): Promise<PageReport> {
  console.log(`\n${colorize(`Analyzing: ${config.name}`, 'cyan')}`);
  
  const { html, renderedContent } = await fetchPage(config.url);
  const metadata = extractMetadata(html);
  
  console.log(`  Keywords defined: ${metadata.keywords.length}`);
  console.log(`  H1 count: ${renderedContent.h1s.length}`);
  console.log(`  H2 count: ${renderedContent.h2s.length}`);
  console.log(`  Body text length: ${renderedContent.text.length} chars`);
  
  const analysis = metadata.keywords.map(keyword => analyzeKeyword(keyword, renderedContent, metadata.title));
  const recommendations = generateRecommendations(analysis);
  const score = calculateScore(analysis);
  
  return {
    url: config.url,
    name: config.name,
    title: metadata.title,
    description: metadata.description,
    keywords: metadata.keywords,
    analysis,
    score,
    recommendations,
  };
}

function printReport(report: PageReport): void {
  console.log(`\n${'='.repeat(80)}`);
  console.log(colorize(`📄 ${report.name} (${report.url})`, 'bright'));
  console.log(`${'='.repeat(80)}`);
  
  console.log(`\n${colorize('Meta Information:', 'blue')}`);
  console.log(`  Title: ${report.title}`);
  console.log(`  Description: ${report.description.substring(0, 100)}...`);
  console.log(`  Keywords: ${report.keywords.length} defined`);
  
  const scoreColor = report.score >= 80 ? 'green' : report.score >= 60 ? 'yellow' : 'red';
  console.log(`\n${colorize('SEO Score:', 'blue')} ${colorize(`${report.score}/100`, scoreColor)}`);
  
  console.log(`\n${colorize('Keyword Analysis:', 'blue')}`);
  console.log(`  ${'Keyword'.padEnd(35)} ${'Content'.padEnd(10)} ${'Count'.padEnd(8)} ${'Title'.padEnd(8)} ${'H1'.padEnd(6)} ${'H2'.padEnd(6)}`);
  console.log(`  ${'-'.repeat(80)}`);
  
  for (const item of report.analysis) {
    const contentIcon = item.inContent ? colorize('✓', 'green') : colorize('✗', 'red');
    const titleIcon = item.inTitle ? colorize('✓', 'green') : colorize('✗', 'red');
    const h1Icon = item.inH1 ? colorize('✓', 'green') : colorize('✗', 'red');
    const h2Icon = item.inH2 ? colorize('✓', 'green') : colorize('✗', 'red');
    const countColor = item.count >= 3 ? 'green' : item.count >= 1 ? 'yellow' : 'red';
    
    console.log(
      `  ${item.keyword.padEnd(35)} ${contentIcon.padEnd(18)} ${colorize(item.count.toString(), countColor).padEnd(16)} ${titleIcon.padEnd(16)} ${h1Icon.padEnd(14)} ${h2Icon}`
    );
  }
  
  if (report.recommendations.length > 0) {
    console.log(`\n${colorize('Recommendations:', 'yellow')}`);
    report.recommendations.forEach(rec => console.log(`  ${rec}`));
  } else {
    console.log(`\n${colorize('✅ All keywords are well optimized!', 'green')}`);
  }
}

function printSummary(reports: PageReport[]): void {
  console.log(`\n\n${'='.repeat(80)}`);
  console.log(colorize('📊 SUMMARY', 'bright'));
  console.log(`${'='.repeat(80)}\n`);
  
  const avgScore = Math.round(reports.reduce((sum, r) => sum + r.score, 0) / reports.length);
  const scoreColor = avgScore >= 80 ? 'green' : avgScore >= 60 ? 'yellow' : 'red';
  
  console.log(`${colorize('Average SEO Score:', 'blue')} ${colorize(`${avgScore}/100`, scoreColor)}\n`);
  
  console.log(`${'Page'.padEnd(30)} ${'Score'.padEnd(10)} ${'Keywords'.padEnd(12)} ${'Issues'}`);
  console.log(`${'-'.repeat(80)}`);
  
  for (const report of reports) {
    const scoreColor = report.score >= 80 ? 'green' : report.score >= 60 ? 'yellow' : 'red';
    const issueCount = report.recommendations.length;
    const issueText = issueCount === 0 ? colorize('None', 'green') : colorize(issueCount.toString(), 'yellow');
    
    console.log(
      `${report.name.padEnd(30)} ${colorize(`${report.score}/100`, scoreColor).padEnd(18)} ${report.keywords.length.toString().padEnd(12)} ${issueText}`
    );
  }
  
  console.log(`\n${colorize('💡 Tip:', 'cyan')} Aim for 80+ score. Ensure keywords appear in content, headings, and title.`);
}

async function main(): Promise<void> {
  console.log(colorize('\n🔍 SEO Keyword Checker\n', 'bright'));
  
  // Check if specific URL is provided
  const args = process.argv.slice(2);
  const urlArg = args.find(arg => arg.startsWith('--url='));
  const specificUrl = urlArg ? urlArg.split('=')[1] : null;
  
  const pagesToCheck = specificUrl
    ? PAGES_TO_CHECK.filter(p => p.url === specificUrl)
    : PAGES_TO_CHECK;
  
  if (pagesToCheck.length === 0) {
    console.error(colorize(`❌ No page found for URL: ${specificUrl}`, 'red'));
    process.exit(1);
  }
  
  console.log(`Checking ${pagesToCheck.length} page(s) against ${BASE_URL}\n`);
  console.log(colorize('⚠️  Make sure your dev server is running (npm run dev)', 'yellow'));
  
  const reports: PageReport[] = [];
  
  for (const page of pagesToCheck) {
    try {
      const report = await analyzePage(page);
      reports.push(report);
      printReport(report);
    } catch (error) {
      console.error(colorize(`\n❌ Error analyzing ${page.name}:`, 'red'));
      console.error(`   ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }
  
  if (reports.length > 1) {
    printSummary(reports);
  }
  
  console.log('\n');
}

main().catch(error => {
  console.error(colorize('\n❌ Fatal error:', 'red'));
  console.error(error);
  process.exit(1);
});
