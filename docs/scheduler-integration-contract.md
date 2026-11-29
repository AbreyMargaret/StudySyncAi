# Scheduler integration contract

Owner: Maximilian (Adaptive Scheduling, Cramming Mode, wellness-aware scheduling)

This is how the quiz module, the wellness check-in and the frontend talk to the scheduler. All shapes are the shared app types in [`src/types/studysync.ts`](../src/types/studysync.ts). Nothing needs converting on the frontend.

## Data flow

```
Quiz module (Abrey)          Wellness check-in           Learning Library
TopicPerformance[]           WellnessCheckIn             Subject[], Topic[]
        │                           │                           │
        ▼                           ▼                           │
performanceAdapter.js        wellnessAdapter.js  ◄──────────────┘
        │                           │
        └─────────────┬─────────────┘
                      ▼
        scheduler.js  (priority → time allocation → sessions + breaks)
                      │
          explainer.js · rescue.js · simulator.js
                      ▼
        planFormatter.js  →  StudyPlan / StudyTask (app types)
                      ▼
        Hono API  /api/scheduler/*  ·  /api/wellness/*
```

## What the quiz module must provide

One `TopicPerformance` per topic that has been quizzed. The scheduler reads only these fields:

| Field | Type | Used for |
|---|---|---|
| `topicId` | string | Matching to `Topic.id` |
| `attemptsCount` | number | Certainty: fewer attempts mean higher priority |
| `latestAccuracy` | number 0–100 or null | Weakness (weighted 70%) |
| `averageAccuracy` | number 0–100 or null | Weakness (weighted 30%) |
| `latestConfidenceGap` | number, or null | Confidence Gap Detector: reported confidence − accuracy. A positive gap (overconfidence) raises priority. |

Topics with no performance entry are treated as **unassessed**. They get neutral accuracy and maximum uncertainty, so they are scheduled early to find hidden gaps.

`aggregateTopicPerformance()` in the app already produces this shape.

## Endpoints

All requests are `POST` with a JSON body (max 1 MB). Errors come back as `{ "error": "message" }`:
- **400**: invalid input; the message is safe to show to the user.
- **413**: the body is too large.
- **500**: a server bug; the message is generic.

### `POST /api/scheduler/plan`

```jsonc
{
  "studentId": "stu-1",
  "subjects": [/* Subject[] */],
  "topics": [/* Topic[] */],
  "performances": [/* TopicPerformance[] */],
  "wellnessCheckIn": {/* WellnessCheckIn, optional */},
  "availableMinutes": 120,         // optional; overrides the check-in, still capped
  "targetExamDate": "2026-12-01",  // optional; used if earlier than the subject's exam
  "crammingMode": true,            // optional; omit for automatic (exam ≤ 7 days away)
  "includeBreaks": true,           // optional, default true
  "startTime": "18:00",            // optional, default "09:00"
  "today": "2026-11-27"            // send the student's LOCAL date (we span 3 time zones)
}
```

Response:

```jsonc
{
  "plan": {/* StudyPlan, ready to save as activeStudyPlan */},
  "decisions": [{ "topicId", "topicName", "rank", "priorityScore", "allocatedMinutes", "summary" }],
  "deferredTopics": [{ "topicId", "topicName" }],     // ranked but did not fit today
  "excludedTopics": [{ "topicId", "title", "reason" }], // e.g. exam already passed
  "wellnessAdjustments": ["Low energy reported, so 90 of your 120 minutes are scheduled.", "..."]
}
```

Each study task's `explanationFactors` powers the "Why this recommendation?" UI.

### `POST /api/scheduler/rescue`: Study Rescue Mode

```jsonc
{
  "plan": {/* the current StudyPlan */},
  "completedTaskIds": ["..."],
  "missedTaskIds": ["..."],
  "remainingMinutes": 50,
  "startTime": "19:00"
}
```

Returns `{ plan, summary }`. `plan.rescueApplied` is `true`, and `summary` is `RescueSummaryItem[]` with action `completed | retained | shortened | deferred` and a reason. Higher-priority work is kept first, and breaks are always kept.

### `POST /api/scheduler/simulate`: Scenario Simulator

The body is the same as `/plan`, plus:

```jsonc
"scenarios": [
  { "name": "Only 1 hour", "availableMinutes": 60 },
  { "name": "Tired", "energyLevel": "low" },
  { "name": "Calculus exam moved up", "examShiftDays": -7, "examShiftSubjectId": "s-calc" }
]
```

Up to 5 scenarios. Each result includes `changes`, `summary`, `topicMinutes` (with `deltaMinutes` against the current plan), `droppedTopics`, `addedTopics`, `studyMinutesDelta` and plain-language `insights`. If a scenario is valid but cannot be scheduled, it returns `{ name, error }` and the others still run.

### `POST /api/wellness/options`

`{ "checkIn": WellnessCheckIn | null, "availableMinutes"?: number }` → the settings the plan will use, plus the `adjustments` explaining them. Useful as a preview on the Wellness page.

## Wellness rules

| Check-in | Effect |
|---|---|
| Energy `low` | 75% of stated time is scheduled; blocks ≤ 20 min; breaks ≥ 10 min |
| Energy `moderate` / `high` | Blocks ≤ 35 / 50 min |
| Intensity `light` / `focused` | Default block × 0.8 / × 1.2 |
| Any | Max 300 study minutes per day |
| Skipped | Standard 25-minute blocks, 5-minute breaks |

All thresholds live in [`backend/src/logic/scheduler/schedulerConfig.js`](../backend/src/logic/scheduler/schedulerConfig.js).

## Running it

The scheduler code lives in [`backend/`](../backend). It runs inside the same Cloudflare Worker as the rest of the app: [`worker/index.ts`](../worker/index.ts) sends `/api/scheduler/*` and `/api/wellness/*` to it, and everything else to the Express server (`/api/ai/*`, `/api/health`).

```bash
pnpm install
pnpm test:backend   # scheduler, wellness, adapters, cramming and API tests
pnpm dev            # app + Worker locally; the scheduler API is on the same origin
```

The frontend calls the routes on the same origin, for example `fetch('/api/scheduler/plan', ...)`. No extra URL setting is needed.
