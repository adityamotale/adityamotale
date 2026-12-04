import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  buildYearlyContributionItem,
  extractReleases,
  mergeWeeklyDelta,
  type GitHubStatsOutput,
  type PeriodMetrics,
  type RepoActivityStat,
  type ViewerRepoNode,
} from "../fetch-github-stats.ts";

describe("extractReleases", () => {
  it("extracts, deduplicates, and sorts releases newest first", () => {
    const viewerRepos: ViewerRepoNode[] = [
      {
        nameWithOwner: "adityamotale/app",
        name: "app",
        isPrivate: false,
        isFork: false,
        isArchived: false,
        stargazerCount: 10,
        forkCount: 2,
        owner: { login: "adityamotale" },
        latestRelease: {
          tagName: "v1.0.0",
          name: "Initial Release",
          publishedAt: "2026-05-01T12:00:00Z",
          url: "https://github.com/adityamotale/app/releases/tag/v1.0.0",
        },
      },
      {
        nameWithOwner: "pid7-org/turbofox",
        name: "turbofox",
        isPrivate: false,
        isFork: false,
        isArchived: false,
        stargazerCount: 50,
        forkCount: 5,
        owner: { login: "pid7-org" },
        banner: { __typename: "Blob" },
        latestRelease: {
          tagName: "v0.4.0",
          name: "Engine Update",
          publishedAt: "2026-09-15T18:00:00Z",
          url: "https://github.com/pid7-org/turbofox/releases/tag/v0.4.0",
        },
      },
    ];

    const activities: RepoActivityStat[] = [
      {
        repository: "adityamotale/app",
        tier: "personal",
        is_private: false,
        is_fork: false,
        commits: 5,
        pull_requests: 1,
        issues: 0,
        reviews: 0,
        additions: 100,
        deletions: 20,
        net_lines: 80,
        total_contributions: 6,
        latest_release: {
          tag_name: "v1.0.0",
          title: "Initial Release",
          published_at: "2026-05-01T12:00:00Z",
        },
      },
      {
        repository: "pid7-org/kosa",
        tier: "organization",
        is_private: false,
        is_fork: false,
        commits: 12,
        pull_requests: 2,
        issues: 0,
        reviews: 1,
        additions: 300,
        deletions: 50,
        net_lines: 250,
        total_contributions: 15,
        has_banner: true,
        latest_release: {
          tag_name: "v0.1.2",
          title: "Patch 2",
          published_at: "2026-08-10T10:00:00Z",
          url: "https://github.com/pid7-org/kosa/releases/tag/v0.1.2",
        },
      },
    ];

    const releases = extractReleases(viewerRepos, activities);

    assert.equal(releases.length, 3);
    assert.equal(releases[0].repo, "pid7-org/turbofox");
    assert.equal(releases[0].tag_name, "v0.4.0");
    assert.equal(releases[0].has_banner, true);
    assert.equal(releases[1].repo, "pid7-org/kosa");
    assert.equal(releases[1].tag_name, "v0.1.2");
    assert.equal(releases[1].has_banner, true);
    assert.equal(releases[2].repo, "adityamotale/app");
    assert.equal(releases[2].tag_name, "v1.0.0");
    assert.equal(releases[2].has_banner, false);
  });
});

describe("mergeWeeklyDelta", () => {
  it("merges incremental weekly delta into cumulative lifetime totals", () => {
    const existing: GitHubStatsOutput = {
      generated_at: "2026-09-12T00:00:00Z",
      period: { from: "2021-01-01T00:00:00Z", to: "2026-09-12T23:59:59Z" },
      user: { login: "adityamotale", name: "Aditya" },
      categories: {
        personal: {
          repositories_count: 1,
          commits: 100,
          pull_requests: 10,
          issues: 2,
          reviews: 0,
          additions: 5000,
          deletions: 1000,
          net_lines: 4000,
          total_contributions: 112,
        },
        organization: {
          repositories_count: 1,
          commits: 200,
          pull_requests: 20,
          issues: 5,
          reviews: 10,
          additions: 15000,
          deletions: 3000,
          net_lines: 12000,
          total_contributions: 235,
        },
        external_oss: {
          repositories_count: 0,
          commits: 0,
          pull_requests: 0,
          issues: 0,
          reviews: 0,
          additions: 0,
          deletions: 0,
          net_lines: 0,
          total_contributions: 0,
        },
      },
      contributions: {
        total: 347,
        commits: 300,
        pull_requests: 30,
        reviews: 10,
        issues: 7,
        public: 347,
        private: 0,
      },
      lines_of_code: {
        total_additions: 20000,
        total_deletions: 4000,
        net_lines: 16000,
      },
      repositories: {
        total: 2,
        public: 2,
        private: 0,
        org: 1,
        total_stars: 20,
        total_forks: 5,
      },
      pull_requests: {
        total: 30,
        merged: 27,
        closed_unmerged: 3,
        open: 0,
        merge_rate_percentage: 90.0,
      },
      streaks_and_consistency: {
        longest_streak_days: 14,
        current_streak_days: 5,
        active_days_count: 120,
        total_days_in_period: 2000,
        activity_rate_percentage: 60.0,
        busiest_day: { date: "2026-08-01", count: 25 },
      },
      languages: [
        { name: "Rust", color: "#dea584", loc: 12000, percentage: 75.0 },
        { name: "TypeScript", color: "#3178c6", loc: 4000, percentage: 25.0 },
      ],
      repositories_contributed_to: [
        {
          repository: "adityamotale/app",
          tier: "personal",
          is_private: false,
          is_fork: false,
          commits: 100,
          pull_requests: 10,
          issues: 2,
          reviews: 0,
          additions: 5000,
          deletions: 1000,
          net_lines: 4000,
          total_contributions: 112,
          languages: [
            {
              name: "TypeScript",
              color: "#3178c6",
              bytes: 10000,
              percentage: 100,
            },
          ],
        },
        {
          repository: "pid7-org/turbofox",
          tier: "organization",
          is_private: false,
          is_fork: false,
          commits: 200,
          pull_requests: 20,
          issues: 5,
          reviews: 10,
          additions: 15000,
          deletions: 3000,
          net_lines: 12000,
          total_contributions: 235,
          languages: [
            { name: "Rust", color: "#dea584", bytes: 50000, percentage: 100 },
          ],
        },
      ],
      releases: [],
      monthly_history: [],
    };

    const windowMetrics: PeriodMetrics = {
      period: { from: "2026-09-13T00:00:00Z", to: "2026-09-19T23:59:59Z" },
      commits: 15,
      lines_of_code: {
        total_additions: 1200,
        total_deletions: 200,
        net_lines: 1000,
      },
      pull_requests: {
        total: 2,
        merged: 2,
        closed_unmerged: 0,
        open: 0,
        merge_rate_percentage: 100.0,
      },
      streaks_and_consistency: {
        longest_streak_days: 6,
        current_streak_days: 6,
        active_days_count: 6,
        total_days_in_period: 7,
        activity_rate_percentage: 85.71,
        busiest_day: { date: "2026-09-15", count: 8 },
      },
      languages: [],
    };

    const windowActivities: RepoActivityStat[] = [
      {
        repository: "pid7-org/turbofox",
        tier: "organization",
        is_private: false,
        is_fork: false,
        commits: 15,
        pull_requests: 2,
        issues: 0,
        reviews: 1,
        additions: 1200,
        deletions: 200,
        net_lines: 1000,
        total_contributions: 18,
      },
    ];

    const result = mergeWeeklyDelta({
      existing,
      windowMetrics,
      windowActivities,
      newReleases: [
        {
          repo: "pid7-org/turbofox",
          tag_name: "v0.5.0",
          title: "Turbofox 0.5.0",
          published_at: "2026-09-18T10:00:00Z",
          url: "https://github.com/pid7-org/turbofox/releases/tag/v0.5.0",
        },
      ],
    });

    assert.equal(result.lines_of_code.total_additions, 21200);
    assert.equal(result.lines_of_code.total_deletions, 4200);
    assert.equal(result.lines_of_code.net_lines, 17000);
    assert.equal(result.contributions.commits, 315);
    assert.equal(result.contributions.pull_requests, 32);
    assert.equal(result.pull_requests.merged, 29);
    assert.equal(result.categories.organization.commits, 215);
    assert.equal(result.categories.organization.net_lines, 13000);
    assert.equal(result.monthly_history?.length, 1);
    assert.equal(result.monthly_history?.[0].commits, 15);
    assert.equal(result.weekly_summary?.commits, 15);
    assert.equal(result.releases?.length, 1);
    assert.equal(result.releases?.[0].tag_name, "v0.5.0");
  });

  it("is idempotent on repeated/overlapping windows and updates period.to, streaks, yearly_contributions, reviews/issues, PR states, and monthly_history", () => {
    const now = new Date("2026-09-19T23:59:59Z");
    const existingYearly = [
      buildYearlyContributionItem(
        2026,
        {
          "2026-09-01": 3,
          "2026-09-11": 4,
          "2026-09-12": 2,
        },
        new Date("2026-09-12T23:59:59Z"),
      ),
    ];

    const existing: GitHubStatsOutput = {
      generated_at: "2026-09-12T23:59:59Z",
      period: { from: "2026-01-01T00:00:00Z", to: "2026-09-12T23:59:59Z" },
      user: { login: "adityamotale", name: "Aditya" },
      categories: {
        personal: {
          repositories_count: 1,
          commits: 10,
          pull_requests: 1,
          issues: 1,
          reviews: 0,
          additions: 100,
          deletions: 20,
          net_lines: 80,
          total_contributions: 12,
        },
        organization: {
          repositories_count: 0,
          commits: 0,
          pull_requests: 0,
          issues: 0,
          reviews: 0,
          additions: 0,
          deletions: 0,
          net_lines: 0,
          total_contributions: 0,
        },
        external_oss: {
          repositories_count: 0,
          commits: 0,
          pull_requests: 0,
          issues: 0,
          reviews: 0,
          additions: 0,
          deletions: 0,
          net_lines: 0,
          total_contributions: 0,
        },
      },
      contributions: {
        total: 12,
        commits: 10,
        pull_requests: 1,
        reviews: 0,
        issues: 1,
        public: 10,
        private: 0,
      },
      lines_of_code: {
        total_additions: 100,
        total_deletions: 20,
        net_lines: 80,
      },
      repositories: {
        total: 1,
        public: 1,
        private: 0,
        org: 0,
        total_stars: 5,
        total_forks: 1,
      },
      pull_requests: {
        total: 1,
        merged: 1,
        closed_unmerged: 0,
        open: 0,
        merge_rate_percentage: 100,
      },
      streaks_and_consistency: {
        longest_streak_days: 2,
        current_streak_days: 2,
        active_days_count: 3,
        total_days_in_period: 255,
        activity_rate_percentage: 1.18,
        busiest_day: { date: "2026-09-11", count: 4 },
      },
      languages: [
        { name: "Rust", color: "#dea584", loc: 100, percentage: 100 },
      ],
      repositories_contributed_to: [
        {
          repository: "adityamotale/app",
          tier: "personal",
          is_private: false,
          is_fork: false,
          commits: 10,
          pull_requests: 1,
          issues: 1,
          reviews: 0,
          additions: 100,
          deletions: 20,
          net_lines: 80,
          total_contributions: 12,
        },
      ],
      releases: [],
      monthly_history: [
        {
          label: "Sep '26",
          month: 9,
          period: { from: "2026-09-01T00:00:00Z", to: "2026-09-12T23:59:59Z" },
          commits: 10,
          lines_of_code: {
            total_additions: 100,
            total_deletions: 20,
            net_lines: 80,
          },
          pull_requests: {
            total: 1,
            merged: 1,
            closed_unmerged: 0,
            open: 0,
            merge_rate_percentage: 100,
          },
          repositories: { total: 4, public: 3, private: 1, org: 1 },
          streaks_and_consistency: {
            longest_streak_days: 2,
            current_streak_days: 2,
            active_days_count: 3,
            total_days_in_period: 12,
            activity_rate_percentage: 25,
            busiest_day: { date: "2026-09-11", count: 4 },
          },
          languages: [],
        },
      ],
      yearly_contributions: existingYearly,
    };

    const updatedYearly = [
      buildYearlyContributionItem(
        2026,
        {
          "2026-09-01": 3,
          "2026-09-11": 4,
          "2026-09-12": 2,
          "2026-09-17": 5,
          "2026-09-18": 6,
          "2026-09-19": 0,
        },
        now,
      ),
    ];

    const windowMetrics: PeriodMetrics = {
      period: { from: "2026-09-13T00:00:00Z", to: "2026-09-19T23:59:59Z" },
      commits: 5,
      lines_of_code: {
        total_additions: 250,
        total_deletions: 50,
        net_lines: 200,
      },
      pull_requests: {
        total: 3,
        merged: 1,
        closed_unmerged: 1,
        open: 1,
        merge_rate_percentage: 33.3,
      },
      streaks_and_consistency: {
        longest_streak_days: 2,
        current_streak_days: 2,
        active_days_count: 2,
        total_days_in_period: 8,
        activity_rate_percentage: 25,
        busiest_day: { date: "2026-09-18", count: 6 },
      },
      languages: [],
    };

    const windowActivities: RepoActivityStat[] = [
      {
        repository: "adityamotale/app",
        tier: "personal",
        is_private: false,
        is_fork: false,
        commits: 5,
        pull_requests: 3,
        issues: 2,
        reviews: 4,
        additions: 250,
        deletions: 50,
        net_lines: 200,
        total_contributions: 14,
      },
    ];

    const firstMerge = mergeWeeklyDelta({
      existing,
      windowMetrics,
      windowActivities,
      deltaContributions: { reviews: 4, issues: 2, private: 1, public: 5 },
      yearlyContributions: updatedYearly,
    });

    // Running a second time with the same window must not double-count
    const secondMerge = mergeWeeklyDelta({
      existing: firstMerge,
      windowMetrics,
      windowActivities,
      deltaContributions: { reviews: 4, issues: 2, private: 1, public: 5 },
      yearlyContributions: updatedYearly,
    });

    assert.equal(secondMerge.period.to, "2026-09-19T23:59:59Z");
    assert.equal(secondMerge.contributions.commits, 15);
    assert.equal(secondMerge.contributions.pull_requests, 4);
    assert.equal(secondMerge.contributions.reviews, 4);
    assert.equal(secondMerge.contributions.issues, 3);
    assert.equal(secondMerge.contributions.private, 1);
    assert.equal(secondMerge.contributions.total, 26); // 12 + 5 + 3 + 4 + 2

    assert.equal(secondMerge.lines_of_code.total_additions, 350);
    assert.equal(secondMerge.lines_of_code.total_deletions, 70);
    assert.equal(secondMerge.lines_of_code.net_lines, 280);

    assert.equal(secondMerge.pull_requests.total, 4);
    assert.equal(secondMerge.pull_requests.merged, 2);
    assert.equal(secondMerge.pull_requests.closed_unmerged, 1);
    assert.equal(secondMerge.pull_requests.open, 1);

    // Streaks & yearly_contributions updated
    assert.equal(secondMerge.yearly_contributions?.[0].total, 20);
    assert.equal(secondMerge.streaks_and_consistency.current_streak_days, 2);
    assert.equal(secondMerge.streaks_and_consistency.total_days_in_period, 262);
    assert.deepEqual(secondMerge.streaks_and_consistency.busiest_day, {
      date: "2026-09-18",
      count: 6,
    });

    // Monthly history repositories preserved and streaks reflect full month (19 days), NOT 8
    const sep = secondMerge.monthly_history?.[0]!;
    assert.deepEqual(sep.repositories, {
      total: 4,
      public: 3,
      private: 1,
      org: 1,
    });
    assert.equal(sep.streaks_and_consistency.total_days_in_period, 19);
    assert.equal(sep.streaks_and_consistency.current_streak_days, 2);
  });
});
