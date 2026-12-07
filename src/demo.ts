import { matchReviewsToClickOuts } from "./reviewMatching.ts";

const clickOuts = [
  { eventId: 1, employeeId: "employee-a", occurredAt: "2026-01-10T12:00:00.000Z" },
  { eventId: 2, employeeId: "employee-b", occurredAt: "2026-01-10T12:08:00.000Z" },
];

const reviews = [
  { reviewId: "review-1", createTime: "2026-01-10T12:09:00.000Z" },
  { reviewId: "review-2", createTime: "2026-01-10T12:11:00.000Z" },
  { reviewId: "review-3", createTime: "2026-01-10T12:25:00.000Z" },
];

const results = matchReviewsToClickOuts(reviews, clickOuts);

console.log("Synthetic demo: scan → Google click-out → review within 10 minutes.");
console.log("A match is an estimate, not proof.\n");
for (const result of results) {
  if (result.state === "matched") {
    console.log(
      `${result.reviewId}: matched to ${result.employeeId} (click ${result.clickEventId}, ${result.deltaMs} ms later)`,
    );
  } else {
    console.log(`${result.reviewId}: unmatched`);
  }
}
