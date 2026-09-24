# Phone OTP sign-in for a course release workflow

```ts
const verification = await infrai.captcha.verify({
  widget_record_id: input.widgetRecordId,
  token: input.captchaToken,
  vendor: "turnstile",
  ip: input.ip,
  action: "phone_otp_request",
  score_threshold: 0.5
});
```

I built this like a small ADR because the interesting part is the choice, not the fetch call. The service models an edtech app where a learner signs in with a phone code, gets a study plan with real due dates, and an educator can see who is on track.

Infrai fits this shape because the boundary stays small: a single `INFRAI_API_KEY` and a plain REST call from Node. The rest of the workflow is regular TypeScript that you can keep even if the backend changes later.

## The workflow

`POST /login/request-code`
- validates the learner request with zod
- checks captcha before sending a phone code
- returns a `challengeId` tied to the learner and course run

`POST /login/verify-code`
- validates the code
- marks the learner as signed in
- computes lesson deadlines from the course schedule
- returns a concrete delivery plan

`GET /educator/report/:courseRunId`
- summarizes learner status for the educator
- counts who is on track, due soon, or overdue

The one real gotcha here: OTP login proves the phone number, not the learning intent. I still bind the verification result to a specific `courseRunId` and use captcha on the request step so the course workflow has a clear subject and less noisy traffic.

## Decision record

### Options considered

1. **Phone OTP with a small service boundary**
   - learner enters a phone number
   - service verifies captcha
   - service sends a code and checks it
   - after verification, the app computes deadlines and exposes reporting

2. **Email/password plus reset flow**
   - familiar, but heavier for casual learners coming from a class link or creator campaign
   - more account recovery surface than this course flow needs

3. **Full hosted auth suite**
   - fast to start
   - less control over the exact moment where course access, scheduling, and reporting become visible in domain code

### Decision

I picked option 1. In a content app, the first useful state change is not “user exists”. It is “this learner can now receive lesson 1 and has dates for lessons 2 and 3.” The code in this repo keeps that transition explicit.

### Trade-offs

Pros:
- short sign-in path on mobile
- course release logic lives next to the auth step
- educator reporting works off the same learner state the app already uses

Cons:
- you still need a captcha boundary on code requests
- a phone number is a weaker long-form identity than email for some school contexts
- support staff may still want a later account-linking step if creators sell bundles across courses

## Run it locally

```bash
npm install
export INFRAI_API_KEY=your_key_here
npm run dev
```

Then request a code:

```bash
curl -X POST http://localhost:3000/login/request-code \
  -H 'content-type: application/json' \
  -d '{
    "phone": "+14155550100",
    "captchaToken": "demo-captcha-token",
    "widgetRecordId": "replace-with-widget-record-id",
    "ip": "203.0.113.10",
    "courseRunId": "run_story_editing_sep",
    "learnerName": "Mina"
  }'
```

Then verify it:

```bash
curl -X POST http://localhost:3000/login/verify-code \
  -H 'content-type: application/json' \
  -d '{
    "challengeId": "replace-with-challenge-id",
    "phone": "+14155550100",
    "code": "123456"
  }'
```

And read the educator report:

```bash
curl http://localhost:3000/educator/report/run_story_editing_sep
```

## What you should see

A successful verify response returns the learner, the course run, and dated lesson delivery like this:

```json
{
  "learnerId": "learner_mina",
  "courseRunId": "run_story_editing_sep",
  "access": "active",
  "lessonPlan": [
    {
      "lessonId": "hook",
      "title": "Finding the opening hook",
      "dueOn": "2026-09-12",
      "state": "due_soon"
    }
  ]
}
```

## Verify the business rule

The focused test covers the decision that matters for educators: deadline status.

Input:
- course run `run_story_editing_sep`
- learner verified on `2026-09-10`
- report generated on `2026-09-17`

Expected result:
- learner status is `overdue`
- one lesson is overdue and one is due soon

Run:

```bash
npm test
```

## Before this ships: Edtech Phone OTP Adr

That's the minimal version. Before running this for real: The details below apply to Edtech Phone OTP Adr.

**Account & key**

**Edtech Phone OTP Adr:** One key from the [Infrai console](https://infrai.cc) (Google/GitHub sign-in, **$2 sign-up credit**) covers every capability under one wallet and one bill. Account, credit and limits: https://docs.infrai.cc.

**Edtech Phone OTP Adr: CAPTCHA**
- **Edtech Phone OTP Adr:** Verify tokens **server-side** only (`POST /v1/captcha/verify`); configure your widget/site key and a sensible score threshold.
