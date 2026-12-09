import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {
  filterPublishedPosts,
  formatBlogDate,
  getAllBlogPosts,
  isPublished,
  parseDateToTimestamp,
} from '../blog.ts';
import { parseMarkdownBlog } from 'mdparser';

const DUMMY_BLOG_A = `---
slug: test-blog-a
title: Blog A Title
created: 01-08-2026
tags: rust
---
First post content.`;

const DUMMY_BLOG_B = `---
slug: test-blog-b
title: Blog B Title
created: 15-09-2026
tags: simd
---
Second post content with table:

| Col1 | Col2 |
|---|---|
| A | B |
`;

const DUMMY_BLOG_C = `---
slug: test-blog-c
title: Blog C Title
created: 10-09-2026
tags: performance
---
Third post content.`;

describe('blog: Date Formatting & Timestamp Utilities', () => {
  it('formats DD-MM-YYYY dates correctly', () => {
    assert.equal(formatBlogDate('15-09-2026'), 'Sep 15, 2026');
    assert.equal(formatBlogDate('01-01-2026'), 'Jan 1, 2026');
  });

  it('formats YYYY-MM-DD dates correctly', () => {
    assert.equal(formatBlogDate('2026-09-15'), 'Sep 15, 2026');
  });

  it('returns raw string for unrecognized formats or empty strings', () => {
    assert.equal(formatBlogDate(''), '');
    assert.equal(formatBlogDate('unknown-date'), 'unknown-date');
  });

  it('converts DD-MM-YYYY and YYYY-MM-DD to comparable timestamps', () => {
    const tsA = parseDateToTimestamp('01-08-2026');
    const tsB = parseDateToTimestamp('15-09-2026');
    const tsC = parseDateToTimestamp('10-09-2026');

    assert.ok(tsB > tsC);
    assert.ok(tsC > tsA);
  });
});

describe('blog: Published Filtering', () => {
  it('treats posts without a published flag as published', async () => {
    const post = await parseMarkdownBlog(DUMMY_BLOG_A);
    assert.equal(isPublished(post), true);
  });

  it('filters unpublished posts unless explicitly included', async () => {
    const published = await parseMarkdownBlog(DUMMY_BLOG_A);
    const draft = await parseMarkdownBlog(`---
slug: draft-post
title: Draft Post
created: 01-12-2026
tags: test
published: false
---
Draft content.`);

    assert.equal(isPublished(draft), false);
    assert.deepEqual(filterPublishedPosts([published, draft]), [published]);
    assert.deepEqual(filterPublishedPosts([published, draft], true), [
      published,
      draft,
    ]);
  });

  it('excludes drafts from the default blog list in production mode', async () => {
    const allPosts = await getAllBlogPosts(true);
    const defaultPosts = await getAllBlogPosts();

    assert.deepEqual(defaultPosts, allPosts.filter(isPublished));
  });
});
