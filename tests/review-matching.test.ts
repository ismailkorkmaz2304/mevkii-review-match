import { describe, expect, it } from "vitest";
import {
  MATCH_WINDOW_MS,
  matchReviewsToClickOuts,
} from "../src/reviewMatching.ts";

describe("review matching (10-minute window)", () => {
  it("uses the closed 10-minute window, rejects reviews after the click, and picks the nearest employee", () => {
    const decide = (
      reviewTime: string,
      candidates: Array<{ eventId: number; employeeId: string; occurredAt: string }>,
    ) => matchReviewsToClickOuts([{ reviewId: "review", createTime: reviewTime }], candidates)[0];

    expect(
      decide("2026-01-10T12:09:59.000Z", [
        { eventId: 1, employeeId: "nine-fifty-nine", occurredAt: "2026-01-10T12:00:00.000Z" },
      ]),
    ).toMatchObject({ state: "matched", employeeId: "nine-fifty-nine", deltaMs: 599_000 });
    expect(
      decide("2026-01-10T12:10:00.000Z", [
        { eventId: 2, employeeId: "exact-ten", occurredAt: "2026-01-10T12:00:00.000Z" },
      ]),
    ).toMatchObject({ state: "matched", employeeId: "exact-ten", deltaMs: 600_000 });
    expect(
      decide("2026-01-10T12:10:00.001Z", [
        { eventId: 3, employeeId: "too-old", occurredAt: "2026-01-10T12:00:00.000Z" },
      ]),
    ).toMatchObject({ state: "unmatched", clickEventId: null });
    expect(
      decide("2026-01-10T12:10:00.000Z", [
        { eventId: 4, employeeId: "too-late", occurredAt: "2026-01-10T12:10:00.001Z" },
      ]),
    ).toMatchObject({ state: "unmatched", clickEventId: null });
    expect(
      decide("2026-01-10T12:10:00.000Z", [
        { eventId: 5, employeeId: "farther", occurredAt: "2026-01-10T12:01:00.000Z" },
        { eventId: 6, employeeId: "nearest", occurredAt: "2026-01-10T12:09:59.000Z" },
      ]),
    ).toMatchObject({ state: "matched", employeeId: "nearest", clickEventId: 6, deltaMs: 1_000 });
  });

  it("uses inclusive boundaries, nearest selection, binary review ordering, and one click once", () => {
    const decisions = matchReviewsToClickOuts(
      [
        { reviewId: "review-z", createTime: "2026-01-10T12:15:00.000Z" },
        { reviewId: "review-b", createTime: "2026-01-10T12:10:00.000Z" },
        { reviewId: "review-a", createTime: "2026-01-10T12:10:00.000Z" },
        { reviewId: "review-zero", createTime: "2026-01-10T12:20:00.000Z" },
      ],
      [
        { eventId: 1, employeeId: "ten-minute", occurredAt: "2026-01-10T12:00:00.000Z" },
        { eventId: 2, employeeId: "nearer", occurredAt: "2026-01-10T12:09:00.000Z" },
        { eventId: 3, employeeId: "zero", occurredAt: "2026-01-10T12:20:00.000Z" },
      ],
    );

    expect(decisions.map((decision) => [decision.reviewId, decision.clickEventId, decision.deltaMs])).toEqual([
      ["review-a", 2, 60_000],
      ["review-b", 1, 600_000],
      ["review-z", null, null],
      ["review-zero", 3, 0],
    ]);
  });

  it("matches a review 9.9 minutes after click-out and rejects 10.1 minutes", () => {
    expect(MATCH_WINDOW_MS).toBe(10 * 60 * 1000);
    const clickAt = "2026-01-10T12:00:00.000Z";
    const atDelta = (deltaMs: number) => new Date(Date.parse(clickAt) + deltaMs).toISOString();
    const decide = (deltaMs: number) =>
      matchReviewsToClickOuts(
        [{ reviewId: "review", createTime: atDelta(deltaMs) }],
        [{ eventId: 1, employeeId: "redirected", occurredAt: clickAt }],
      )[0];

    const ninePointNineMs = 9.9 * 60 * 1000;
    const tenPointOneMs = 10.1 * 60 * 1000;
    expect(ninePointNineMs).toBe(594_000);
    expect(tenPointOneMs).toBe(606_000);

    expect(decide(ninePointNineMs)).toMatchObject({
      state: "matched",
      employeeId: "redirected",
      clickEventId: 1,
      deltaMs: 594_000,
    });
    expect(decide(MATCH_WINDOW_MS)).toMatchObject({
      state: "matched",
      employeeId: "redirected",
      deltaMs: 600_000,
    });
    expect(decide(tenPointOneMs)).toMatchObject({
      state: "unmatched",
      employeeId: null,
      clickEventId: null,
      deltaMs: null,
    });
  });

  it("leaves an exact nearest tie unmatched without consuming either click", () => {
    const decisions = matchReviewsToClickOuts(
      [
        { reviewId: "tied", createTime: "2026-01-10T12:05:00.000Z" },
        { reviewId: "later", createTime: "2026-01-10T12:09:54.000Z" },
      ],
      [
        { eventId: 10, employeeId: "one", occurredAt: "2026-01-10T12:00:00.000Z" },
        { eventId: 11, employeeId: "two", occurredAt: "2026-01-10T12:00:00.000Z" },
      ],
    );

    expect(decisions[0]).toMatchObject({
      reviewId: "tied",
      state: "unmatched",
      clickEventId: null,
      deltaMs: null,
    });
    expect(decisions[1]).toMatchObject({
      reviewId: "later",
      state: "unmatched",
      clickEventId: null,
      deltaMs: null,
    });
  });

  it("still honors a custom window when one is passed", () => {
    const fiveMinutes = 5 * 60 * 1000;
    const decide = (reviewTime: string) =>
      matchReviewsToClickOuts(
        [{ reviewId: "review", createTime: reviewTime }],
        [{ eventId: 1, employeeId: "custom", occurredAt: "2026-01-10T12:00:00.000Z" }],
        fiveMinutes,
      )[0];

    expect(decide("2026-01-10T12:05:00.000Z")).toMatchObject({ state: "matched", deltaMs: 300_000 });
    expect(decide("2026-01-10T12:05:00.001Z")).toMatchObject({ state: "unmatched" });
  });

  it("throws on invalid timestamps", () => {
    expect(() =>
      matchReviewsToClickOuts(
        [{ reviewId: "review", createTime: "not-a-date" }],
        [{ eventId: 1, employeeId: "a", occurredAt: "2026-01-10T12:00:00.000Z" }],
      ),
    ).toThrow("INVALID_REVIEW_CREATE_TIME");
    expect(() =>
      matchReviewsToClickOuts(
        [{ reviewId: "review", createTime: "2026-01-10T12:00:00.000Z" }],
        [{ eventId: 1, employeeId: "a", occurredAt: "also-bad" }],
      ),
    ).toThrow("INVALID_CLICK_OCCURRED_AT");
  });
});
