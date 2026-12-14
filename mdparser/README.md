# mdparser

An opinionated, fast Markdown blog compiler with built-in LaTeX equations, Shiki syntax highlighting, responsive tables, callouts, footnotes, and post validation.

## Features

- **YAML Frontmatter**: Parses title, slug, created/lastUpdated dates, tags, and description.
- **GFM Markdown Tables**: Responsive table blocks with column alignments (`:---`, `:---:`, `---:`) and cell styling (bold, italics, code, math).
- **Custom Blocks**: `<>` and `~` containers with language tags, copy buttons, and captions (`@desc`).
- **Image Blocks**: Markdown image lines (bare or inside `<>`/`~`) render as semantic `<figure>`/`<figcaption>` with build-time path and naming validation; the `.webp` extension is appended automatically.
- **Internal Blog Links**: `[text](@blog:003)` resolves to the canonical `/blog/<slug>/` route of `003.md` at build time.
- **LaTeX Math**: Inline `$math$` and display `$$math$$` powered by KaTeX.
- **Callouts**: `> [!INFO]`, `> [!TIP]`, `> [!NOTE]`, `> [!TASK]`, `> [!WARNING]`, `> [!CAUTION]`.
- **Glossary & Footnotes**: Automatic extraction of `@glossary` definitions and `@references` footnote anchors.
- **Integrity Validation**: Built-in validator catching syntax leaks, unlinked citations, bad dates, and malformed tags.

## Installation

### In Local Workspace / Monorepo (Dev Dependency)

```json
{
  "devDependencies": {
    "mdparser": "file:../mdparser"
  }
}
```

### In Other Projects via GitHub

To install directly from GitHub without publishing to npm:

```bash
# Using Git repository URL with subdirectory (npm 7+)
npm install --save-dev git+https://github.com/adityamotale/adityamotale.git#master&subdirectory=mdparser
```

Or if extracted to its own repository:

```bash
npm install --save-dev github:adityamotale/mdparser#master
```

## Quickstart

```typescript
import { parseMarkdownBlog, validateBlogPost } from "mdparser";

const rawMarkdown = `---
slug: fast-simd-scans
title: Fast SIMD Scans in Rust
created: 15-09-2026
tags: rust, simd, performance
---

Benchmarking vector throughput:

| Metric | Latency | Speedup |
|:---|:---:|---:|
| Baseline | 66 ns | 1.0x |
| AVX2 | 11 ns | **6.0x** |
`;

const post = await parseMarkdownBlog(rawMarkdown);
console.log(post.frontmatter);
console.log(post.html);

const errors = validateBlogPost(post);
if (errors.length > 0) {
  console.error("Blog validation errors:", errors);
}
```

## Content Syntax

Images use a standard Markdown image path with **no extension**; the parser appends `.webp` automatically. A bare image line is enough, with an optional `@desc` caption on the following line:

```markdown
![2-16-16-1 MLP Forward Pass](/images/004-001)
@desc Architecture and forward data flow of the 2 -> 16 -> 16 -> 1 MLP
```

The `<>` and `~` block wrappers still work and can be used for consistency with other custom blocks:

```markdown
<>
![2-16-16-1 MLP Forward Pass](/images/004-001)
@desc Architecture and forward data flow of the 2 -> 16 -> 16 -> 1 MLP
</>
```

Internal post links use the numeric blog ID (the `.md` filename), not a hardcoded slug:

```markdown
See [previous matmul post](@blog:003).
```

Same-page section links use plain Markdown anchors (`#...`). They render with a `section-link` class and a smaller `#` prefix so they can be themed separately from external links (and never open a new tab):

```markdown
With the [forward pass](#forward-pass) in place.
```

## Build-Time Reference Validation

Pass reference context to `parseMarkdownBlog(rawMarkdown, options)` when parsing content from disk:

```typescript
const post = await parseMarkdownBlog(rawMarkdown, {
  sourcePath: "/repo/blogs/004.md", // supplies blog ID "004"
  blogsDir: "/repo/blogs", // used to resolve @blog:<id>
  publicDir: "/repo/website/public", // used to verify /images/... files
});
```

The parser throws (and aborts the build) if an image source includes an extension, if the referenced `.webp` file is missing, if its extensionless path does not match `/images/<blogId>-<imageSeq>` with a 3-digit sequence and the current blog ID, or if an `@blog:<id>` target file/slug cannot be found.
