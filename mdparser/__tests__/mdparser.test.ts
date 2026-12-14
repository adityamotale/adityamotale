import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import fsSync from "node:fs";
import path from "node:path";
import os from "node:os";
import {
  parseFrontmatter,
  parseMarkdownBlog,
  parseSimpleMarkdownInline,
  parseTableBlock,
  splitTableRow,
  isTableDelimiterRow,
  getColumnAlignment,
  slugify,
  validateBlogPost,
  validateAllBlogPosts,
  isValidDateString,
} from "../src/index.ts";

const DUMMY_BLOG_POST = `---
slug: dummy-speed-test
title: Dummy Benchmark & Table Post
created: 10-09-2026
last-updated: 12-09-2026
description: A mock blog post containing all markdown extensions for isolated unit testing.
tags: rust, benchmarks, simd, tables
---

Welcome to this synthetic blog post demonstrating **bold text**, _italic text_, and \`inline code\`.
We also reference inline math $E = mc^2$ and citation[^algo-1].

## ⁕ Benchmark Summary

Below is a standalone table comparing execution metrics:

| Metric | Baseline | Optimized | Speedup |
| :--- | :---: | ---: | ---: |
| Latency | 66 ns | 11 ns | **6.0x** |
| Cycles | 174 | 29 | **6.0x** |
| Branch Misses | 21% | 0% | 100% |

## § Custom Block With Table

<>
| Operation | Throughput | Status |
|:---|:---:|---:|
| Vector Scan | 4.2 GB/s | \`PASS\` |
| Bitmask Filter | 8.9 GB/s | \`PASS\` |
@desc High-performance vector scanning benchmarks on dummy data
</>

## Code Snippet Example

<>
\`\`\`rust
pub fn dummy_simd_scan(data: &[u8]) -> usize {
    data.iter().filter(|&&b| b == 0xFF).count()
}
\`\`\`
@desc Rust implementation of dummy scan
</>

~
\`\`\`c
int dummy_c_scan(const unsigned char *buf, size_t len);
\`\`\`
@desc C extern signature
~

> [!TIP]
> Hardware acceleration yields significant latency reductions.

> [!WARNING]
> Ensure alignment before calling unaligned load intrinsics.

{@anim (001) visual demo showing 512-bit vector register comparison}

{ANIM002: second animation format demo}

### Equations Section

$$
\\text{Speedup} = \\frac{T_{\\text{old}}}{T_{\\text{new}}}
$$

Here is an unordered list:

* First item with \`code\`
* Second item with **emphasis**

And an ordered list:

1. Initialize buffer
2. Load vector register
3. Compute mask

@glossary

* SIMD: Single Instruction Multiple Data parallel execution model.
* AVX-512: 512-bit vector extensions on modern x86 processors.

@references

[^algo-1]: Fast scanning algorithm reference guide, 2026.
`;

describe("mdparser: Frontmatter Parsing", () => {
  it("correctly parses valid YAML frontmatter fields", () => {
    const { frontmatter, content } = parseFrontmatter(DUMMY_BLOG_POST);
    assert.equal(frontmatter.slug, "dummy-speed-test");
    assert.equal(frontmatter.title, "Dummy Benchmark & Table Post");
    assert.equal(frontmatter.created, "10-09-2026");
    assert.equal(frontmatter.lastUpdated, "12-09-2026");
    assert.equal(
      frontmatter.description,
      "A mock blog post containing all markdown extensions for isolated unit testing.",
    );
    assert.deepEqual(frontmatter.tags, [
      "rust",
      "benchmarks",
      "simd",
      "tables",
    ]);
    assert.equal(frontmatter.published, true);
    assert.ok(content.startsWith("Welcome to this synthetic blog post"));
  });

  it("parses the published flag as a boolean", () => {
    const draft = `---
slug: draft-post
published: false
---
Body text only`;
    const live = `---
slug: live-post
published: true
---
Body text only`;

    assert.equal(parseFrontmatter(draft).frontmatter.published, false);
    assert.equal(parseFrontmatter(live).frontmatter.published, true);
  });

  it("falls back to default values when optional fields are missing", () => {
    const minimal = `---
slug: minimal-post
---
Body text only`;
    const { frontmatter, content } = parseFrontmatter(minimal);
    assert.equal(frontmatter.slug, "minimal-post");
    assert.equal(frontmatter.title, "Untitled Post");
    assert.equal(frontmatter.created, "");
    assert.equal(frontmatter.lastUpdated, "");
    assert.deepEqual(frontmatter.tags, []);
    assert.equal(frontmatter.description, undefined);
    assert.equal(frontmatter.published, true);
    assert.equal(content, "Body text only");
  });

  it("supports id as fallback for slug", () => {
    const markdown = `---
id: custom-id-slug
title: Post with ID
---
Content`;
    const { frontmatter } = parseFrontmatter(markdown);
    assert.equal(frontmatter.slug, "custom-id-slug");
  });

  it("throws error when frontmatter block is missing", () => {
    assert.throws(
      () => parseFrontmatter("No frontmatter here\nJust text"),
      /Invalid blog markdown: missing YAML frontmatter block/,
    );
  });
});

describe("mdparser: Markdown Tables", () => {
  it("splits table row into cells correctly, handling leading/trailing pipes and escapes", () => {
    const cells1 = splitTableRow("| Col 1 | Col 2 | Col 3 |");
    assert.deepEqual(cells1, ["Col 1", "Col 2", "Col 3"]);

    const cells2 = splitTableRow("Col A | Col B");
    assert.deepEqual(cells2, ["Col A", "Col B"]);

    const cellsEscaped = splitTableRow("| Key | Escaped \\| Pipe | Val |");
    assert.deepEqual(cellsEscaped, ["Key", "Escaped | Pipe", "Val"]);
  });

  it("validates table delimiter rows correctly", () => {
    assert.equal(isTableDelimiterRow(["---", "---"]), true);
    assert.equal(isTableDelimiterRow([":---", ":---:", "---:"]), true);
    assert.equal(isTableDelimiterRow([":-:", ":-", "-:"]), true);
    assert.equal(isTableDelimiterRow(["abc", "---"]), false);
    assert.equal(isTableDelimiterRow([]), false);
  });

  it("determines column alignment from delimiter syntax", () => {
    assert.equal(getColumnAlignment(":---"), "left");
    assert.equal(getColumnAlignment("---"), "left");
    assert.equal(getColumnAlignment(":---:"), "center");
    assert.equal(getColumnAlignment(":-:"), "center");
    assert.equal(getColumnAlignment("---:"), "right");
    assert.equal(getColumnAlignment("-:"), "right");
  });

  it("parses standalone markdown table block with alignments and cell formatting", () => {
    const tableMd = `| Item | Alignment | Score |
|:---|:---:|---:|
| **Alpha** | Center | \`100\` |
| *Beta* | Center | \`200\` |`;

    const html = parseTableBlock(tableMd);
    assert.ok(html !== null);
    assert.ok(html.includes("custom-table-container not-prose"));
    assert.ok(
      html.includes(
        '<table class="w-full m-0 text-left font-mono text-xs sm:text-sm border-collapse">',
      ),
    );
    assert.ok(
      html.includes(
        "text-[var(--color-accent)] font-semibold border-r border-rp-highlight-med/30",
      ),
    );
    assert.ok(html.includes("bg-rp-surface/80"));
    assert.ok(html.includes("Item</th>"));
    assert.ok(html.includes("Alignment</th>"));
    assert.ok(html.includes("Score</th>"));
    assert.ok(html.includes("<strong>Alpha</strong>"));
    assert.ok(html.includes("<em>Beta</em>"));
    assert.ok(html.includes("<code>100</code>"));
    assert.ok(html.includes("<code>200</code>"));
  });

  it("renders table with optional description caption when inside custom blocks", () => {
    const tableMd = `| Metric | Value |
|---|---|
| IPC | 2.5 |`;

    const html = parseTableBlock(tableMd, "Benchmarking IPC results");
    assert.ok(html !== null);
    assert.ok(html.includes("custom-table-container"));
    assert.ok(html.includes("table-desc"));
    assert.ok(html.includes("Benchmarking IPC results"));
  });

  it("returns null for non-table markdown blocks", () => {
    assert.equal(
      parseTableBlock("Just a normal paragraph without pipes."),
      null,
    );
    assert.equal(parseTableBlock("Single line with pipe | not table"), null);
    assert.equal(parseTableBlock("Line 1 | Line 2\nNot delimiter line"), null);
  });
});

describe("mdparser: Full Blog Post Parser (Isolated Dummy Post)", () => {
  it("parses dummy post and renders standalone table HTML", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes('<div class="custom-table-container'));
    assert.ok(parsed.html.includes("Latency"));
    assert.ok(parsed.html.includes("66 ns"));
    assert.ok(parsed.html.includes("<strong>6.0x</strong>"));
  });

  it("parses markdown table inside custom angle block <> with @desc caption", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes("Vector Scan"));
    assert.ok(parsed.html.includes("4.2 GB/s"));
    assert.ok(
      parsed.html.includes(
        "High-performance vector scanning benchmarks on dummy data",
      ),
    );
  });

  it("renders custom angle and tilde code blocks with Shiki syntax highlighting and copy buttons", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes("custom-code-block-angle"));
    assert.ok(parsed.html.includes("custom-code-block-tilde"));
    assert.ok(parsed.html.includes("Rust"));
    assert.ok(parsed.html.includes("copy-code-btn"));
    assert.ok(parsed.html.includes("Rust implementation of dummy scan"));
    assert.ok(parsed.html.includes("C extern signature"));
    assert.ok(parsed.html.includes("data-code="));
  });

  it("renders callouts for [!TIP] and [!WARNING]", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes("callout-tip"));
    assert.ok(
      parsed.html.includes(
        "Hardware acceleration yields significant latency reductions.",
      ),
    );
    assert.ok(parsed.html.includes("callout-warning"));
    assert.ok(
      parsed.html.includes(
        "Ensure alignment before calling unaligned load intrinsics.",
      ),
    );
  });

  it("renders animation tags for both {@anim (...)} and {ANIM...}", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes('data-anim-id="001"'));
    assert.ok(
      parsed.html.includes(
        "visual demo showing 512-bit vector register comparison",
      ),
    );
    assert.ok(parsed.html.includes('data-anim-id="ANIM002"'));
    assert.ok(parsed.html.includes("second animation format demo"));
  });

  it("renders LaTeX math equations via KaTeX", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes("katex"));
    assert.ok(parsed.html.includes("Speedup"));
  });

  it("renders headers with section anchors and symbols (§ and ⁕)", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes('id="benchmark-summary"'));
    assert.ok(parsed.html.includes("⁕"));
    assert.ok(parsed.html.includes('id="custom-block-with-table"'));
    assert.ok(parsed.html.includes("§"));
    assert.ok(parsed.html.includes('id="equations-section"'));
  });

  it("renders ordered and unordered lists", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.html.includes('<ul class="list-none'));
    assert.ok(parsed.html.includes("First item with <code>code</code>"));
    assert.ok(parsed.html.includes('<ol class="list-decimal'));
    assert.ok(parsed.html.includes("Initialize buffer"));
  });

  it("extracts glossary section into structured items", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.equal(parsed.glossary.length, 2);
    assert.equal(parsed.glossary[0].term, "SIMD");
    assert.ok(
      parsed.glossary[0].definitionHtml.includes(
        "Single Instruction Multiple Data",
      ),
    );
    assert.equal(parsed.glossary[1].term, "AVX-512");
  });

  it("extracts references and links footnotes in prose", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.equal(parsed.references.length, 1);
    assert.equal(parsed.references[0].id, "algo-1");
    assert.ok(
      parsed.references[0].contentHtml.includes(
        "Fast scanning algorithm reference guide",
      ),
    );
    assert.ok(parsed.html.includes('href="#fn-algo-1"'));
    assert.ok(parsed.html.includes('id="fnref-algo-1"'));
  });

  it("calculates word count and reading time", async () => {
    const parsed = await parseMarkdownBlog(DUMMY_BLOG_POST);
    assert.ok(parsed.wordCount > 10);
    assert.ok(parsed.readTimeMinutes >= 1);
  });
});

describe("mdparser: Slugify, Dates, and Inline Utilities", () => {
  it("slugifies titles with special characters and symbols", () => {
    assert.equal(slugify("§ Hello World!"), "hello-world");
    assert.equal(
      slugify("⁕ AVX-512 & SIMD Performance"),
      "avx-512-simd-performance",
    );
    assert.equal(slugify("Simple Title 123"), "simple-title-123");
  });

  it("parses inline markdown links, formatting and math", () => {
    const input =
      "Check **bold**, _italic_, `code`, and [Google](https://google.com) plus $x+y$.";
    const output = parseSimpleMarkdownInline(input);
    assert.ok(output.includes("<strong>bold</strong>"));
    assert.ok(output.includes("<em>italic</em>"));
    assert.ok(output.includes("<code>code</code>"));
    assert.ok(
      output.includes(
        '<a href="https://google.com" target="_blank" rel="noreferrer">Google</a>',
      ),
    );
    assert.ok(output.includes("katex"));
  });

  it("styles same-page section links differently from URL links", () => {
    const input =
      "See [forward pass](#forward-pass) and [Google](https://google.com).";
    const output = parseSimpleMarkdownInline(input);
    assert.ok(
      output.includes(
        '<a href="#forward-pass" class="section-link"><span class="section-link-hash">#</span>forward pass</a>',
      ),
    );
    assert.ok(!output.includes('href="#forward-pass" target="_blank"'));
    assert.ok(
      output.includes(
        '<a href="https://google.com" target="_blank" rel="noreferrer">Google</a>',
      ),
    );
    assert.ok(!output.includes('section-link-hash">#</span>Google'));
  });

  it("renders section links in full blog posts with the section-link class", async () => {
    const post = `---
slug: section-link-test
title: Section Links
created: 13-12-2026
tags: test
---
With the [forward pass](#forward-pass) in place.`;
    const parsed = await parseMarkdownBlog(post);
    assert.ok(
      parsed.html.includes('href="#forward-pass" class="section-link"'),
    );
    assert.ok(parsed.html.includes('<span class="section-link-hash">#</span>'));
  });

  it("protects inline code from emphasis/math and supports parens in link URLs", () => {
    const input =
      "Use `some_var_name` and `$not_math$` with [FMA](https://en.wikipedia.org/wiki/FMA_(instruction)).";
    const output = parseSimpleMarkdownInline(input);
    assert.ok(output.includes("<code>some_var_name</code>"));
    assert.ok(output.includes("<code>$not_math$</code>"));
    assert.ok(
      output.includes(
        '<a href="https://en.wikipedia.org/wiki/FMA_(instruction)" target="_blank" rel="noreferrer">FMA</a>',
      ),
    );
  });

  it("parses code blocks and links inside @references", async () => {
    const post = `---
slug: ref-code-test
title: Ref Code Test
created: 01-09-2026
tags: test
---
Citation[^r1].

@references

[^r1]: Intro with [\`core::arch\`](https://doc.rust-lang.org/core/arch/index.html).

\`\`\`rs
let x = 1;
\`\`\`
`;
    const parsed = await parseMarkdownBlog(post);
    assert.equal(parsed.references.length, 1);
    assert.ok(
      parsed.references[0].contentHtml.includes(
        '<a href="https://doc.rust-lang.org/core/arch/index.html" target="_blank" rel="noreferrer"><code>core::arch</code></a>',
      ),
    );
    assert.ok(parsed.references[0].contentHtml.includes("custom-code-block"));
  });

  it("validates date strings according to format and calendar bounds", () => {
    assert.equal(isValidDateString("15-09-2026"), true);
    assert.equal(isValidDateString("2026-09-15"), true);
    assert.equal(isValidDateString("99-99-9999"), false);
    assert.equal(isValidDateString("invalid-date"), false);
  });
});

describe("mdparser: Authoring Error Catching (Validator Unit Tests)", () => {
  it("catches missing frontmatter, bad dates, and empty tags", async () => {
    const invalidPost = `---
slug: Invalid Slug Spaces!
title:
created: 99-99-9999
tags:
---
Body text.`;

    const parsed = await parseMarkdownBlog(invalidPost);
    const errors = validateBlogPost(parsed);

    assert.ok(errors.some((e) => e.field === "slug"));
    assert.ok(errors.some((e) => e.field === "title"));
    assert.ok(errors.some((e) => e.field === "created"));
    assert.ok(errors.some((e) => e.field === "tags"));
  });

  it("catches unlinked footnote citations", async () => {
    const postWithBrokenFootnote = `---
slug: broken-footnote
title: Post with Missing Reference
created: 01-09-2026
tags: test
---
Here is a citation[^missing-ref] that has no definition.

@references

[^other-ref]: Other reference.
`;

    const parsed = await parseMarkdownBlog(postWithBrokenFootnote);
    const errors = validateBlogPost(parsed);

    assert.ok(
      errors.some(
        (e) =>
          e.field === "references" &&
          e.message.includes("Footnote citation '[^missing-ref]'"),
      ),
    );
  });

  it("catches duplicate slugs across multiple posts", async () => {
    const post1 = await parseMarkdownBlog(`---
slug: duplicate-slug
title: Post 1
created: 01-09-2026
tags: a
---
Content 1`);

    const post2 = await parseMarkdownBlog(`---
slug: duplicate-slug
title: Post 2
created: 02-09-2026
tags: b
---
Content 2`);

    const errors = validateAllBlogPosts([post1, post2]);
    assert.ok(
      errors.some((e) => e.message.includes("Duplicate slug 'duplicate-slug'")),
    );
  });
});

describe("mdparser: Image Blocks and Blog-ID Links", () => {
  const blogsDir = path.resolve(process.cwd(), "../blogs");
  const publicDir = path.resolve(process.cwd(), "../website/public");
  const ctx = { blogId: "004", blogsDir, publicDir };

  const imagePost = (src: string) => `---
slug: image-test
title: Image Test
created: 13-12-2026
tags: test
---
<>
![MLP diagram](${src})
@desc MLP architecture diagram
</>
`;

  const bareImagePost = (src: string, withDesc = true) => `---
slug: bare-image-test
title: Bare Image Test
created: 13-12-2026
tags: test
---
![MLP diagram](${src})
${withDesc ? "@desc MLP architecture diagram" : ""}
`;

  it("renders a markdown image inside <> as a semantic figure with caption", async () => {
    const parsed = await parseMarkdownBlog(imagePost("/images/004-001"), ctx);
    assert.ok(parsed.html.includes('<figure class="custom-image-block'));
    assert.ok(parsed.html.includes('src="/images/004-001.webp"'));
    assert.ok(parsed.html.includes('alt="MLP diagram"'));
    assert.ok(parsed.html.includes('loading="lazy"'));
    assert.ok(parsed.html.includes("<figcaption"));
    assert.ok(parsed.html.includes("custom-image-desc"));
    assert.ok(parsed.html.includes("MLP architecture diagram"));
  });

  it("renders a bare markdown image line as a figure with caption", async () => {
    const parsed = await parseMarkdownBlog(
      bareImagePost("/images/004-001"),
      ctx,
    );
    assert.ok(parsed.html.includes('<figure class="custom-image-block'));
    assert.ok(parsed.html.includes('src="/images/004-001.webp"'));
    assert.ok(parsed.html.includes("<figcaption"));
    assert.ok(parsed.html.includes("custom-image-desc"));
    assert.ok(parsed.html.includes("MLP architecture diagram"));
    assert.ok(!parsed.html.includes("<>"));
  });

  it("renders a bare markdown image line without a caption", async () => {
    const parsed = await parseMarkdownBlog(
      bareImagePost("/images/004-001", false),
      ctx,
    );
    assert.ok(parsed.html.includes('<figure class="custom-image-block'));
    assert.ok(parsed.html.includes('src="/images/004-001.webp"'));
    assert.ok(!parsed.html.includes("<figcaption"));
  });

  it("throws a build-halting error for a missing image file", async () => {
    await assert.rejects(
      parseMarkdownBlog(imagePost("/images/004-999"), ctx),
      /does not exist on disk/,
    );
  });

  it("throws a build-halting error for a missing bare image file", async () => {
    await assert.rejects(
      parseMarkdownBlog(bareImagePost("/images/004-999"), ctx),
      /does not exist on disk/,
    );
  });

  it("throws when the image filename blog ID does not match the current post", async () => {
    await assert.rejects(
      parseMarkdownBlog(imagePost("/images/003-001"), ctx),
      /does not match the current blog ID '004'/,
    );
  });

  it("throws when the image filename violates the naming convention", async () => {
    await assert.rejects(
      parseMarkdownBlog(imagePost("/images/diagram"), ctx),
      /Expected \/images\/<blogId>-<imageSeq>/,
    );
  });

  it("rejects image sources with an explicit file extension", async () => {
    for (const src of ["/images/004-001.png", "/images/004-001.webp"]) {
      await assert.rejects(
        parseMarkdownBlog(imagePost(src), ctx),
        /must not be written/,
      );
    }
  });

  it("resolves @blog:<id> to the canonical route while keeping the link text", async () => {
    const post = `---
slug: blog-link-test
title: Blog Link Test
created: 13-12-2026
tags: test
---
See [previous matmul post](@blog:003).`;
    const parsed = await parseMarkdownBlog(post, ctx);
    assert.ok(
      parsed.html.includes(
        'href="/blog/optimizing-matmul-in-rust-from-naive-loops-to-blis/"',
      ),
    );
    assert.ok(parsed.html.includes(">previous matmul post</a>"));
    assert.ok(!parsed.html.includes("@blog:"));
  });

  it("throws a build-halting error for a non-existent @blog:<id> target", async () => {
    const post = `---
slug: broken-blog-link-test
title: Broken Blog Link Test
created: 13-12-2026
tags: test
---
See [missing post](@blog:999).`;
    await assert.rejects(
      parseMarkdownBlog(post, ctx),
      /no blog post '999\.md' exists/,
    );
  });

  it("throws when the @blog:<id> target has no valid slug", async () => {
    const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "mdparser-blog-"));
    try {
      await fs.writeFile(
        path.join(tempDir, "099.md"),
        `---\ntitle: No Slug Post\ncreated: 13-12-2026\ntags: test\n---\nContent`,
      );
      const post = `---
slug: no-slug-target-test
title: No Slug Target Test
created: 13-12-2026
tags: test
---
See [no slug](@blog:099).`;
      await assert.rejects(
        parseMarkdownBlog(post, { ...ctx, blogsDir: tempDir }),
        /missing or invalid slug/,
      );
    } finally {
      await fs.rm(tempDir, { recursive: true, force: true });
    }
  });
});

describe("mdparser: Live Blog Integrity Suite (blogs/ directory)", () => {
  it("validates all live blog posts in blogs/ directory for formatting and structure", async () => {
    const blogsDir = path.resolve(process.cwd(), "../blogs");
    const targetDir = fsSync.existsSync(blogsDir)
      ? blogsDir
      : path.resolve(process.cwd(), "blogs");

    assert.ok(
      fsSync.existsSync(targetDir),
      `Blogs directory should exist at ${targetDir}`,
    );

    const files = await fs.readdir(targetDir);
    const mdFiles = files.filter((f) => f.endsWith(".md"));
    assert.ok(
      mdFiles.length > 0,
      "Should find at least one markdown post in blogs/",
    );

    const parsedPosts = [];
    for (const file of mdFiles) {
      const filePath = path.join(targetDir, file);
      const raw = await fs.readFile(filePath, "utf-8");
      const parsed = await parseMarkdownBlog(raw, {
        sourcePath: filePath,
        blogsDir: targetDir,
        publicDir: path.resolve(targetDir, "../website/public"),
      });
      parsedPosts.push({ parsed, file });
    }

    const allErrors = [];
    for (const { parsed, file } of parsedPosts) {
      const errors = validateBlogPost(parsed, file);
      allErrors.push(...errors);
    }

    if (allErrors.length > 0) {
      const formatted = allErrors
        .map((e) => `  - [${e.file || e.slug}][${e.field}]: ${e.message}`)
        .join("\n");
      assert.fail(`Live blog validation failed:\n${formatted}`);
    }
  });
});
