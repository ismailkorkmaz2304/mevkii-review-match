# mevkii-review-match

A small, standalone helper extracted from [Mevkii](https://mevkii.com.tr) and built with [Grok Build](https://grok.com).

Mevkii is an employee-QR Google review funnel for local businesses. A customer scans an employee's QR and clicks through to Google. If a review appears on that business's Google page within 10 minutes, this algorithm matches the review to that employee. **The match is an estimate, not proof.**

This repository is only the matching function, unit tests with synthetic fixtures, and a tiny demo. It is not the Mevkii product, and it does not talk to Google or to any live service.

## How it works

1. Each click-out (from an employee's QR) has a time and an employee id.
2. Each review has a time.
3. Reviews are considered in time order (ties broken by review id).
4. A review is matched to the nearest unused click-out that happened at or before the review, within a 10-minute window (inclusive).
5. If two click-outs are equally near, the review stays unmatched and neither click-out is used.
6. A click-out can be used for at most one review.

You can pass a custom window in milliseconds. The default is 10 minutes.

## Run

Requires Node.js 20 or later.

```sh
npm install
npm test
npm run demo
```

## License

MIT © 2026 İsmail Korkmaz
