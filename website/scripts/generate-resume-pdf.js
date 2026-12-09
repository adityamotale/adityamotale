import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, PDFString, rgb } from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const rootDir = path.resolve(__dirname, '../..');
const statsPath = path.resolve(rootDir, 'data/github-stats.json');
const blogsDir = path.resolve(rootDir, 'blogs');

// User contact credentials
const CONTACT = {
  email: 'adityamotale.22@gmail.com',
  phone: '+91 8329437944',
  site: 'https://adii.fyi',
  github: 'https://github.com/adityamotale',
  twitter: 'https://x.com/arctic_byte',
  linkedin: 'https://www.linkedin.com/in/aditya-motale'
};

let stats = {
  categories: {
    organization: { commits: 2218 },
    personal: { commits: 1550 },
    external_oss: { total_contributions: 11 }
  },
  lines_of_code: { net_lines: 87823, total_additions: 1748252, total_deletions: 926304 },
  repositories: { public: 18, private: 10, total: 53 },
  contributions: { commits: 3580 },
  streaks_and_consistency: { current_streak_days: 12, longest_streak_days: 112, active_days_count: 1036, activity_rate_percentage: 95.7 },
  pull_requests: { merge_rate_percentage: 97.4, merged: 228, total: 234 },
  repositories_contributed_to: [],
  languages: [
    { name: 'Rust', percentage: 73.0 },
    { name: 'TypeScript', percentage: 8.0 },
    { name: 'C', percentage: 7.0 },
    { name: 'Assembly', percentage: 4.0 }
  ]
};

if (fs.existsSync(statsPath)) {
  try {
    stats = JSON.parse(fs.readFileSync(statsPath, 'utf-8'));
  } catch (err) {
    console.warn('Could not parse github-stats.json, using fallback stats', err);
  }
}

function formatBlogDate(dateStr) {
  if (!dateStr) return '';
  const parts = dateStr.split(/[-/]/);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  if (parts.length === 3) {
    if (parts[2].length === 4) {
      const day = parseInt(parts[0], 10);
      const monthIdx = parseInt(parts[1], 10) - 1;
      const year = parts[2];
      if (monthIdx >= 0 && monthIdx < 12 && !isNaN(day)) {
        return `${months[monthIdx]} ${day}, ${year}`;
      }
    } else if (parts[0].length === 4) {
      const year = parts[0];
      const monthIdx = parseInt(parts[1], 10) - 1;
      const day = parseInt(parts[2], 10);
      if (monthIdx >= 0 && monthIdx < 12 && !isNaN(day)) {
        return `${months[monthIdx]} ${day}, ${year}`;
      }
    }
  }
  return dateStr;
}

function parseDateToTimestamp(dStr) {
  if (!dStr) return 0;
  const parts = dStr.split(/[-/]/);
  if (parts.length === 3) {
    if (parts[2].length === 4) {
      return new Date(Number(parts[2]), Number(parts[1]) - 1, Number(parts[0])).getTime();
    } else if (parts[0].length === 4) {
      return new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2])).getTime();
    }
  }
  const t = new Date(dStr).getTime();
  return isNaN(t) ? 0 : t;
}

async function getRecentWritingList(limit = 5) {
  const items = [];

  // Local blog posts
  if (fs.existsSync(blogsDir)) {
    const files = fs.readdirSync(blogsDir).filter((f) => f.endsWith('.md'));
    for (const f of files) {
      const raw = fs.readFileSync(path.join(blogsDir, f), 'utf-8');
      const publishedMatch = raw.match(/^published:\s*(.*)$/m);
      if (publishedMatch && publishedMatch[1].trim().toLowerCase() === 'false') continue;
      const titleMatch = raw.match(/^title:\s*(.*)$/m);
      const slugMatch = raw.match(/^slug:\s*(.*)$/m);
      const dateMatch = raw.match(/^created:\s*(.*)$/m);
      if (titleMatch && slugMatch) {
        const rawDate = dateMatch ? dateMatch[1].trim() : '';
        items.push({
          title: titleMatch[1].trim(),
          url: `https://adii.fyi/blog/${slugMatch[1].trim()}`,
          dateStr: formatBlogDate(rawDate),
          timestamp: parseDateToTimestamp(rawDate),
          isExternal: false
        });
      }
    }
  }

  // Fetch pid7 blog posts if reachable
  try {
    const sitemapRes = await fetch('https://pid7.com/sitemap.xml', {
      signal: AbortSignal.timeout(2000)
    });
    if (sitemapRes.ok) {
      const xml = await sitemapRes.text();
      const urlBlocks = xml.match(/<url>[\s\S]*?<\/url>/g) || [];
      for (const block of urlBlocks) {
        const locMatch = block.match(/<loc>([^<]+)<\/loc>/);
        const lastmodMatch = block.match(/<lastmod>([^<]+)<\/lastmod>/);
        if (!locMatch || !locMatch[1].includes('/blog/')) continue;
        const loc = locMatch[1].trim();
        const lastmod = lastmodMatch ? lastmodMatch[1].trim() : '';

        try {
          const pageRes = await fetch(loc, { signal: AbortSignal.timeout(2000) });
          if (pageRes.ok) {
            const html = await pageRes.text();
            const titleMatch = html.match(/<title[^>]*>([^<]+)<\/title>/i);
            const title = titleMatch
              ? titleMatch[1].replace(/^pid7\s*[×\-–—|]\s*/i, '').trim()
              : loc.split('/').filter(Boolean).pop().replace(/[-_]/g, ' ');
            const pubDateMatch = html.match(/["']datePublished["']\s*:\s*["']([^"']+)["']/i);
            const dateVal = pubDateMatch ? pubDateMatch[1] : lastmod;
            items.push({
              title,
              url: loc,
              dateStr: formatBlogDate(dateVal),
              timestamp: parseDateToTimestamp(dateVal),
              isExternal: true
            });
          }
        } catch {}
      }
    }
  } catch {}

  // Fallback to ensure pid7 articles are included even in offline/sandboxed execution
  if (!items.some((p) => p.url.includes('pid7.com'))) {
    items.push({
      title: 'Searching through 150 GiB of Text per Second with SIMD',
      url: 'https://pid7.com/blog/searching-150gb-text-per-second',
      dateStr: formatBlogDate('13-11-2026'),
      timestamp: parseDateToTimestamp('13-11-2026'),
      isExternal: true
    });
  }

  items.sort((a, b) => b.timestamp - a.timestamp);
  return items.slice(0, limit);
}

export async function generateResumePdf() {
  const doc = await PDFDocument.create();
  doc.registerFontkit(fontkit);

  doc.setCreationDate(new Date(0));
  doc.setModificationDate(new Date(0));
  doc.setProducer('pdf-lib');

  const fontRegularPath = path.resolve(rootDir, 'website/fonts/JetBrainsMono-Regular.ttf');
  const fontBoldPath = path.resolve(rootDir, 'website/fonts/JetBrainsMono-Bold.ttf');
  const fontSerifPath = path.resolve(
    rootDir,
    'website/node_modules/@fontsource/instrument-serif/files/instrument-serif-latin-400-italic.woff'
  );

  const regularBytes = fs.readFileSync(fontRegularPath);
  const boldBytes = fs.readFileSync(fontBoldPath);
  const serifBytes = fs.readFileSync(fontSerifPath);

  const font = await doc.embedFont(regularBytes, { subset: true });
  const fontBold = await doc.embedFont(boldBytes, { subset: true });
  const fontSerifItalic = await doc.embedFont(serifBytes, { subset: true });

  const pageWidth = 595.28;
  const pageHeight = 841.89;
  const page = doc.addPage([pageWidth, pageHeight]);

  // Rosé Pine Dawn (Light Theme) Palette with Rose Accent
  const cBase = rgb(0.980, 0.957, 0.929);    // #faf4ed (Dawn surface base)
  const cText = rgb(0.341, 0.322, 0.475);    // #575279 (Dawn text)
  const cSubtle = rgb(0.475, 0.459, 0.576);  // #797593 (Dawn subtle)
  const cMuted = rgb(0.596, 0.576, 0.647);   // #9893a5 (Dawn muted)
  const cAccent = rgb(0.843, 0.510, 0.494);  // #d7827e (Dawn rose accent)
  const cPine = rgb(0.157, 0.412, 0.514);    // #286983 (Dawn pine)
  const cBorder = rgb(0.875, 0.855, 0.851);  // #dfdad9 (Dawn highlight-med)
  const cDot = rgb(0.760, 0.740, 0.780);     // dotted underline

  // Draw full-page Dawn light background
  page.drawRectangle({
    x: 0,
    y: 0,
    width: pageWidth,
    height: pageHeight,
    color: cBase
  });

  const left = 36;
  const right = 559;
  let y = 808;

  function addLink(rect, url) {
    const linkAnnotation = doc.context.obj({
      Type: 'Annot',
      Subtype: 'Link',
      Rect: rect,
      Border: [0, 0, 0],
      A: {
        Type: 'Action',
        S: 'URI',
        URI: PDFString.of(url)
      }
    });
    const linkRef = doc.context.register(linkAnnotation);
    page.node.addAnnot(linkRef);
  }

  function drawDottedUnderline(x1, x2, lineY, color = cDot) {
    const dotSpacing = 2.4;
    const dotWidth = 0.8;
    for (let cur = x1; cur < x2; cur += dotSpacing) {
      page.drawRectangle({
        x: cur,
        y: lineY,
        width: Math.min(dotWidth, x2 - cur),
        height: 0.5,
        color
      });
    }
  }

  function drawClickableText(text, x, yPos, size, url, textColor = cSubtle, dotColor = cDot, useBold = false) {
    const f = useBold ? fontBold : font;
    page.drawText(text, { x, y: yPos, size, font: f, color: textColor });
    const textW = f.widthOfTextAtSize(text, size);
    drawDottedUnderline(x, x + textW, yPos - 1.5, dotColor);
    addLink([x, yPos - 2.5, x + textW, yPos + size + 1], url);
    return textW;
  }

  function drawSectionHeader(title, comment = '') {
    y -= 17;
    page.drawText('>', { x: left, y, size: 8, font: fontBold, color: cAccent });
    page.drawText(title.toUpperCase(), { x: left + 10, y, size: 8, font: fontBold, color: cText });
    const titleWidth = fontBold.widthOfTextAtSize(title.toUpperCase(), 8);
    page.drawLine({
      start: { x: left + 14 + titleWidth, y: y + 3 },
      end: { x: right, y: y + 3 },
      thickness: 0.5,
      color: cBorder
    });
    if (comment) {
      y -= 9.5;
      page.drawText(`// ${comment}`, { x: left + 10, y, size: 6.8, font, color: cMuted });
    }
    y -= 9.5;
  }

  // Header: Wordmark "aditya" in Instrument Serif Italic & Site Link
  const logoSize = 28;
  const logoBaseline = y - 18;
  page.drawText('aditya', {
    x: left,
    y: logoBaseline,
    size: logoSize,
    font: fontSerifItalic,
    color: cAccent
  });
  const logoW = fontSerifItalic.widthOfTextAtSize('aditya', logoSize);
  addLink([left, logoBaseline - 4, left + logoW, logoBaseline + logoSize], CONTACT.site);

  function wrapLines(text, maxWidth, fontSize) {
    const words = text.split(/\s+/);
    const lines = [];
    let current = '';
    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, fontSize) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        current = word;
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  // 1. ABOUT
  y = logoBaseline - 12;
  drawSectionHeader('About', 'bio');
  const aboutText =
    "I'm an engineer by choice, mostly because I actually care about how things work underneath. " +
    "Most software is way slower and messier than it needs to be, so I like building things that " +
    "stay fast and don't hide what they're doing. The better you understand what's underneath, " +
    "the more you get out of AI. And that gap is only getting wider.";
  for (const line of wrapLines(aboutText, right - left, 7.2)) {
    page.drawText(line, { x: left, y, size: 7.2, font, color: cSubtle });
    y -= 10.5;
  }

  // 2. CONTACT
  drawSectionHeader('Contact', 'reach & profiles');
  const contactCol1 = left;
  const contactCol2 = left + 265;
  const contactValOffset = 44;

  // Row 1: email (left) & github (right)
  page.drawText('email:', { x: contactCol1, y, size: 7.2, font, color: cSubtle });
  drawClickableText(CONTACT.email, contactCol1 + contactValOffset, y, 7.2, `mailto:${CONTACT.email}`, cText, cDot);

  page.drawText('github:', { x: contactCol2, y, size: 7.2, font, color: cSubtle });
  drawClickableText('@adityamotale', contactCol2 + contactValOffset, y, 7.2, CONTACT.github, cText, cDot);
  y -= 11;

  // Row 2: phone (left) & twitter (right)
  page.drawText('phone:', { x: contactCol1, y, size: 7.2, font, color: cSubtle });
  drawClickableText(
    CONTACT.phone,
    contactCol1 + contactValOffset,
    y,
    7.2,
    `tel:${CONTACT.phone.replace(/[\s-]/g, '')}`,
    cText,
    cDot
  );

  page.drawText('twitter:', { x: contactCol2, y, size: 7.2, font, color: cSubtle });
  drawClickableText('@arctic_byte', contactCol2 + contactValOffset, y, 7.2, CONTACT.twitter, cText, cDot);
  y -= 11;

  // Row 3: site (left) & linkedin (right)
  page.drawText('site:', { x: contactCol1, y, size: 7.2, font, color: cSubtle });
  drawClickableText('adii.fyi', contactCol1 + contactValOffset, y, 7.2, CONTACT.site, cText, cDot);

  page.drawText('linkedin:', { x: contactCol2, y, size: 7.2, font, color: cSubtle });
  drawClickableText('in/aditya-motale', contactCol2 + contactValOffset, y, 7.2, CONTACT.linkedin, cText, cDot);
  y -= 10.5;

  // 3. TELEMETRY (3x2 Grid matching homepage structure)
  drawSectionHeader('Telemetry', 'metrics');

  const formatCompact = (num) => {
    const abs = Math.abs(num);
    if (abs >= 1_000_000) return `${(num / 1_000_000).toFixed(2)}M`;
    if (abs >= 1_000) return `${(num / 1_000).toFixed(1)}k`;
    return String(num);
  };

  // Scope
  const orgCommits = stats.categories?.organization?.commits ?? 2218;
  const personalCommits = stats.categories?.personal?.commits ?? 1550;
  const ossContribs = stats.categories?.external_oss?.total_contributions ?? 11;
  const totalScope = orgCommits + personalCommits + ossContribs || 1;
  const orgPct = Math.round((orgCommits / totalScope) * 100);
  const personalPct = Math.round((personalCommits / totalScope) * 100);

  // PRs
  const prData = stats.pull_requests || {};
  const prMergeRate = (prData.merge_rate_percentage ?? 97.4).toFixed(1);
  const prMerged = prData.merged ?? 228;

  // Churn
  const loc = stats.lines_of_code || {};
  const addFormatted = formatCompact(loc.total_additions || 1748252);
  const delFormatted = formatCompact(loc.total_deletions || 926304);
  const addDelRatio = ((loc.total_additions || 1748252) / ((loc.total_deletions || 926304) || 1)).toFixed(2);

  // Streak
  const streaks = stats.streaks_and_consistency || {};
  const currentStreak = streaks.current_streak_days ?? 12;
  const longestStreak = streaks.longest_streak_days ?? 112;

  // Languages (dynamic top 3 from stats.languages)
  const LANG_ABBR = {
    TypeScript: 'TS',
    JavaScript: 'JS',
    Assembly: 'Asm',
  };
  const topLanguages = [...(stats.languages || [])]
    .sort((a, b) => (b.percentage ?? 0) - (a.percentage ?? 0) || (b.loc ?? 0) - (a.loc ?? 0))
    .slice(0, 3)
    .map((l) => ({
      label: LANG_ABBR[l.name] ?? l.name,
      pct: Math.round(l.percentage),
    }));
  const primaryLang = topLanguages[0];
  const secondaryLangs = topLanguages.slice(1);

  // Repositories (own/org/oss breakdown from stats.categories)
  const personalRepos = stats.categories?.personal?.repositories_count ?? 0;
  const orgRepos = stats.categories?.organization?.repositories_count ?? 0;
  const ossRepos = stats.categories?.external_oss?.repositories_count ?? 0;
  const totalTrackedRepos = personalRepos + orgRepos + ossRepos;
  const repoParts = [`${personalRepos} own`, `${orgRepos} org`];
  if (ossRepos > 0) repoParts.push(`${ossRepos} oss`);

  const col1X = left;
  const col2X = left + 265;

  // Row 1: prs (left) & scope (right)
  page.drawText('prs:', { x: col1X, y, size: 7.2, font, color: cSubtle });
  page.drawText(`${prMergeRate}% merge rate`, { x: col1X + 44, y, size: 7.2, font: fontBold, color: cText });
  const prMergeW = fontBold.widthOfTextAtSize(`${prMergeRate}% merge rate`, 7.2);
  page.drawText(` (${prMerged} merged)`, { x: col1X + 44 + prMergeW, y, size: 7.2, font, color: cMuted });

  page.drawText('scope:', { x: col2X, y, size: 7.2, font, color: cSubtle });
  page.drawText(`${orgPct}% org`, { x: col2X + 44, y, size: 7.2, font: fontBold, color: cText });
  const orgW = fontBold.widthOfTextAtSize(`${orgPct}% org`, 7.2);
  page.drawText(' · ', { x: col2X + 44 + orgW, y, size: 7.2, font, color: cMuted });
  const dotW1 = font.widthOfTextAtSize(' · ', 7.2);
  page.drawText(`${personalPct}% personal`, { x: col2X + 44 + orgW + dotW1, y, size: 7.2, font, color: cSubtle });
  y -= 11;

  // Row 2: churn (left) & streak (right)
  page.drawText('churn:', { x: col1X, y, size: 7.2, font, color: cSubtle });
  page.drawText(`${addDelRatio}:1 ratio`, { x: col1X + 44, y, size: 7.2, font: fontBold, color: cText });
  const churnRatioW = fontBold.widthOfTextAtSize(`${addDelRatio}:1 ratio`, 7.2);
  page.drawText(` (+${addFormatted} / -${delFormatted})`, { x: col1X + 44 + churnRatioW, y, size: 7.2, font, color: cMuted });

  page.drawText('streak:', { x: col2X, y, size: 7.2, font, color: cSubtle });
  page.drawText(`${currentStreak}d current`, { x: col2X + 44, y, size: 7.2, font: fontBold, color: cText });
  const streakW = fontBold.widthOfTextAtSize(`${currentStreak}d current`, 7.2);
  page.drawText(` (${longestStreak}d max)`, { x: col2X + 44 + streakW, y, size: 7.2, font, color: cMuted });
  y -= 11;

  // Row 3: stack (left) & repos (right)
  page.drawText('stack:', { x: col1X, y, size: 7.2, font, color: cSubtle });
  if (primaryLang) {
    const primaryText = `${primaryLang.label} ${primaryLang.pct}%`;
    page.drawText(primaryText, { x: col1X + 44, y, size: 7.2, font: fontBold, color: cText });
    if (secondaryLangs.length > 0) {
      const primaryW = fontBold.widthOfTextAtSize(primaryText, 7.2);
      page.drawText(' · ', { x: col1X + 44 + primaryW, y, size: 7.2, font, color: cMuted });
      const dotW2 = font.widthOfTextAtSize(' · ', 7.2);
      const secText = secondaryLangs.map((l) => `${l.label} ${l.pct}%`).join(' · ');
      page.drawText(secText, { x: col1X + 44 + primaryW + dotW2, y, size: 7.2, font, color: cSubtle });
    }
  } else {
    page.drawText('--', { x: col1X + 44, y, size: 7.2, font, color: cMuted });
  }

  page.drawText('repos:', { x: col2X, y, size: 7.2, font, color: cSubtle });
  const totalReposStr = `${totalTrackedRepos}`;
  page.drawText(totalReposStr, { x: col2X + 44, y, size: 7.2, font: fontBold, color: cText });
  const reposW = fontBold.widthOfTextAtSize(totalReposStr, 7.2);
  page.drawText(` (${repoParts.join(' · ')})`, { x: col2X + 44 + reposW, y, size: 7.2, font, color: cMuted });
  y -= 10.5;

  // 4. EDUCATION
  drawSectionHeader('Education', 'degree & background');
  const eduCol1 = left;
  const eduCol2 = left + 265;

  page.drawText('degree:', { x: eduCol1, y, size: 7.2, font, color: cSubtle });
  page.drawText('B.Tech (CSE)', { x: eduCol1 + 44, y, size: 7.2, font: fontBold, color: cText });

  page.drawText('period:', { x: eduCol2, y, size: 7.2, font, color: cSubtle });
  page.drawText('Jun 2020 – Jun 2024 (4 yrs)', { x: eduCol2 + 44, y, size: 7.2, font, color: cText });
  y -= 11;

  page.drawText('major:', { x: eduCol1, y, size: 7.2, font, color: cSubtle });
  page.drawText('Computer Science & Engineering', { x: eduCol1 + 44, y, size: 7.2, font, color: cText });

  page.drawText('inst:', { x: eduCol2, y, size: 7.2, font, color: cSubtle });
  page.drawText('Marathwada Inst. of Technology', { x: eduCol2 + 44, y, size: 7.2, font, color: cText });
  y -= 10.5;

  // 5. WRITING (Top 5 posts matching homepage including pid7 posts)
  drawSectionHeader('Writing', 'recent posts');
  const writingList = await getRecentWritingList(5);

  for (const post of writingList) {
    drawClickableText(post.title, left, y, 7.2, post.url, cText, cDot);
    const dateW = font.widthOfTextAtSize(post.dateStr, 7.2);
    page.drawText(post.dateStr, { x: right - dateW, y, size: 7.2, font, color: cMuted });
    y -= 10.5;
  }

  // 6. EXPERIENCE
  drawSectionHeader('Experience', '2021 mobile · 2024–present independent systems & contract');

  function drawExperienceEntry({ tag, period, role, repos, orgs, stack, impact }) {
    page.drawText(`[ ${tag} ]`, { x: left, y, size: 7.8, font: fontBold, color: cText });
    const periodW = font.widthOfTextAtSize(period, 7.2);
    page.drawText(period, { x: right - periodW, y, size: 7.2, font, color: cMuted });
    y -= 11.5;

    const valueX = left + 48;
    const maxValueW = right - valueX;

    if (role) {
      page.drawText('role:', { x: left + 10, y, size: 7.2, font, color: cMuted });
      page.drawText(role, { x: valueX, y, size: 7.2, font, color: cText });
      y -= 10.5;
    }

    if (repos && Array.isArray(repos)) {
      page.drawText('repos:', { x: left + 10, y, size: 7.2, font, color: cMuted });
      let curX = valueX;
      for (let i = 0; i < repos.length; i++) {
        const repo = repos[i];
        curX += drawClickableText(repo.name, curX, y, 7.2, repo.url, cPine, cDot);

        if (i < repos.length - 1) {
          page.drawText(' · ', { x: curX, y, size: 7.2, font, color: cMuted });
          curX += font.widthOfTextAtSize(' · ', 7.2);
        }
      }
      y -= 10.5;
    }

    if (orgs) {
      page.drawText('orgs:', { x: left + 10, y, size: 7.2, font, color: cMuted });
      page.drawText(orgs, { x: valueX, y, size: 7.2, font, color: cText });
      y -= 10.5;
    }

    if (stack) {
      page.drawText('stack:', { x: left + 10, y, size: 7.2, font, color: cMuted });
      for (const line of wrapLines(stack, maxValueW, 7.2)) {
        page.drawText(line, { x: valueX, y, size: 7.2, font, color: cSubtle });
        y -= 10.5;
      }
    }

    if (impact) {
      page.drawText('impact:', { x: left + 10, y, size: 7.2, font, color: cMuted });
      for (const line of wrapLines(impact, maxValueW, 7.2)) {
        page.drawText(line, { x: valueX, y, size: 7.2, font, color: cSubtle });
        y -= 10.5;
      }
    }
    y -= 3.5;
  }

  const pid7Repos = [
    { name: 'turbofox', url: 'https://github.com/pid7-org/turbofox' },
    { name: 'ashwa', url: 'https://github.com/pid7-org/ashwa' },
    { name: 'turbo_crc', url: 'https://github.com/pid7-org/turbo_crc' },
    { name: 'frozen-core', url: 'https://github.com/pid7-org/frozen-core' },
    { name: 'kosa', url: 'https://github.com/pid7-org/kosa' }
  ];

  drawExperienceEntry({
    tag: 'Independent Software Engineer — pid7-org & Contract',
    period: 'Jul 2024 – Present',
    role: 'Author & Maintainer (pid7-org) · Independent Contractor',
    repos: pid7Repos,
    stack: 'Rust · AVX2 SIMD · Lock-Free Concurrency · Memory-Mapped I/O · TypeScript',
    impact:
      'Designed and built low-level systems software from scratch, including a lock-free concurrent KV engine (turbofox) with memory-mapped persistence and explicit sync barriers, plus AVX2 SIMD search and CRC32C crates. Alongside systems work, deliver end-to-end web and mobile contract builds for clients.'
  });

  drawExperienceEntry({
    tag: 'Internships — Mobile Engineering',
    period: 'Nov 2021 – Apr 2024 (9 mos total)',
    orgs: 'Multiple Early-Stage Startups',
    stack: 'Flutter · Dart · Android · REST APIs',
    impact:
      'Built 0-to-1 MVP mobile applications from scratch across multiple short college stints, owning app architecture, state management, and API integration.'
  });

  // 7. PROJECTS
  drawSectionHeader('Projects', 'featured projects across orgs & personal');
  const featuredProjects = [
    {
      name: 'turbofox',
      url: 'https://github.com/pid7-org/turbofox',
      desc: 'Embedded concurrent KV storage engine with memory-mapped persistence & lock-free index'
    },
    {
      name: 'ashwa',
      url: 'https://github.com/pid7-org/ashwa',
      desc: 'Hardware accelerated routines for single substring search using AVX2 SIMD intrinsics'
    },
    {
      name: 'turbo_crc',
      url: 'https://github.com/pid7-org/turbo_crc',
      desc: 'Hardware accelerated CRC32C checksum calculation using dedicated CPU instructions'
    },
    {
      name: 'shyena',
      url: 'https://github.com/adityamotale/shyena',
      desc: 'Keyboard-first automation launcher & transient PowerShell runtime for Windows'
    }
  ];

  for (const proj of featuredProjects) {
    const nameW = drawClickableText(proj.name, left, y, 7.2, proj.url, cPine, cDot, true);
    page.drawText(` — ${proj.desc}`, {
      x: left + nameW,
      y,
      size: 7.2,
      font,
      color: cSubtle
    });
    y -= 10.5;
  }

  return await doc.save();
}

const publicDir = path.resolve(__dirname, '../public');
if (!fs.existsSync(publicDir)) {
  fs.mkdirSync(publicDir, { recursive: true });
}

// Generate aditya.pdf
const outputPath = path.resolve(publicDir, 'aditya.pdf');

generateResumePdf().then((pdfBytes) => {
  const newBuffer = Buffer.from(pdfBytes);

  fs.writeFileSync(outputPath, newBuffer);

  console.log(`✅ Resume PDF successfully generated at: ${outputPath} (${pdfBytes.length} bytes)`);
}).catch((err) => {
  console.error('❌ Failed to generate resume PDF:', err);
  process.exit(1);
});
