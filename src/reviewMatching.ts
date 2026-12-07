import { Buffer } from "node:buffer";

/** Default match window: a review must appear within 10 minutes after a click-out. */
export const MATCH_WINDOW_MS = 10 * 60 * 1000;

export type ReviewToEvaluate = {
  reviewId: string;
  createTime: string;
};

export type ClickCandidate = {
  eventId: number;
  employeeId: string;
  occurredAt: string;
};

export type ReviewMatch = {
  reviewId: string;
  createTime: string;
  state: "unmatched" | "matched";
  employeeId: string | null;
  clickEventId: number | null;
  deltaMs: number | null;
};

function instant(value: string, errorCode: string) {
  const parsed = Date.parse(value);
  if (!Number.isFinite(parsed)) throw new Error(errorCode);
  return parsed;
}

function compareBinary(left: string, right: string) {
  return Buffer.compare(Buffer.from(left, "utf8"), Buffer.from(right, "utf8"));
}

/**
 * Match each review to the nearest unused click-out that happened at or before
 * the review, within `windowMs` (default 10 minutes).
 *
 * If two click-outs are equally near, the review stays unmatched and neither
 * click-out is consumed. A click-out can be used for at most one review.
 * The result is an estimate, not proof that the same person wrote the review.
 */
export function matchReviewsToClickOuts(
  reviews: ReviewToEvaluate[],
  clickCandidates: ClickCandidate[],
  windowMs: number = MATCH_WINDOW_MS,
): ReviewMatch[] {
  const matchWindowMs = Number.isFinite(windowMs) && windowMs >= 0 ? windowMs : MATCH_WINDOW_MS;
  const orderedReviews = reviews
    .map((review) => ({
      ...review,
      createTimeMs: instant(review.createTime, "INVALID_REVIEW_CREATE_TIME"),
    }))
    .sort(
      (left, right) =>
        left.createTimeMs - right.createTimeMs || compareBinary(left.reviewId, right.reviewId),
    );
  const candidates = clickCandidates.map((candidate) => ({
    ...candidate,
    occurredAtMs: instant(candidate.occurredAt, "INVALID_CLICK_OCCURRED_AT"),
  }));
  const consumed = new Set<number>();

  return orderedReviews.map((review) => {
    const eligible = candidates
      .filter((candidate) => {
        const deltaMs = review.createTimeMs - candidate.occurredAtMs;
        return !consumed.has(candidate.eventId) && deltaMs >= 0 && deltaMs <= matchWindowMs;
      })
      .map((candidate) => ({
        candidate,
        deltaMs: review.createTimeMs - candidate.occurredAtMs,
      }))
      .sort(
        (left, right) =>
          left.deltaMs - right.deltaMs || left.candidate.eventId - right.candidate.eventId,
      );
    const nearest = eligible[0];
    if (!nearest || eligible[1]?.deltaMs === nearest.deltaMs) {
      return {
        reviewId: review.reviewId,
        createTime: review.createTime,
        state: "unmatched" as const,
        employeeId: null,
        clickEventId: null,
        deltaMs: null,
      };
    }

    consumed.add(nearest.candidate.eventId);
    return {
      reviewId: review.reviewId,
      createTime: review.createTime,
      state: "matched" as const,
      employeeId: nearest.candidate.employeeId,
      clickEventId: nearest.candidate.eventId,
      deltaMs: nearest.deltaMs,
    };
  });
}
