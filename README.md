# StudySync AI

**Your learning, in sync.**

StudySync AI is an AI-powered adaptive learning and study management platform designed to help students study smarter, identify knowledge gaps, and manage academic demands while considering their well-being.

Developed for the **STEM2Connect AI Hackathon 2026 — Education track**.

- [Live application](https://studysync-ai-preview.studysync-ai-team.workers.dev/)
- [Source code](https://github.com/AbreyMargaret/StudySyncAi)

## Project Demonstration

[Watch the StudySync AI Demo](https://vimeo.com/1251181208)

## Problem and motivation

Students often juggle academic deadlines, large volumes of learning materials, and competing responsibilities. Studying longer does not necessarily mean studying effectively: learners may overlook knowledge gaps, repeatedly practice familiar questions, or struggle to adjust their study plans when circumstances change.

StudySync AI brings resource organization, assessment, feedback, and adaptive planning into one workspace. Its goal is to help students decide what to study, when to study, and what to review next.

## Features

| Feature | Description |
| --- | --- |
| Learning Library | Organize subjects, topics, key concepts, notes and uploaded materials. Edit and delete topics, and archive subjects. |
| AI Quiz Generation | Generate questions using Gemini from selected study materials or topic metadata. |
| Adaptive Question Rotation | Select questions using completed quiz history, with Adaptive Practice, Unanswered First, Review Mistakes and Random Practice modes. |
| Question Coverage | Display never-attempted questions, questions last answered correctly, and questions needing review. |
| Confidence Gap Detector | Compare self-reported confidence before an assessment with actual quiz accuracy. |
| Teach-Back AI | Evaluate a student's explanation of a topic and provide feedback. |
| Performance Analytics | Monitor quiz performance, confidence calibration and topic-level review needs. |
| Adaptive Study Scheduler | Build study plans using topic performance, deadlines, available time and wellness inputs. |
| Study Rescue and Cramming Mode | Adjust study plans when available study time is limited or plans fall behind. |
| Wellness Check-in | Allow students to reflect on energy and study preferences to inform scheduling. |
| Explainable Decisions | Explain the factors behind study recommendations. |

## Technology stack

| Layer | Technologies |
| --- | --- |
| Frontend | React, TypeScript, Vite, Tailwind CSS |
| Backend | Express.js, Cloudflare Workers, Node.js compatibility |
| AI | Google Gemini API, Google Gen AI SDK |
| Database | Cloudflare D1 (SQLite-compatible SQL) |
| Client persistence | Browser localStorage |
| Visualization | Recharts |
| Deployment and tooling | Wrangler, Cloudflare Vite plugin, pnpm, Git, GitHub |
| Design and prototyping | Figma Make, Google AI Studio |

## Architecture

```mermaid
flowchart TD
    U[Student] --> UI[React and TypeScript frontend]
    UI --> L[Browser localStorage]
    UI --> Q[Question rotation and confidence analysis]
    UI --> S[Adaptive study scheduler]
    UI --> API[Express API on Cloudflare Workers]
    API --> G[Google Gemini API]
    API --> D[(Cloudflare D1)]
    API --> R[Validation and rate limiting]
```

Gemini assists with content generation and feedback. The application's TypeScript algorithms handle question selection, scoring, confidence-gap calculation and scheduling. D1 stores synchronized copies of the question bank and completed quiz attempts; the browser remains the active source of workspace state in this MVP.

### Database schema

```mermaid
erDiagram
    WORKSPACES ||--o{ QUESTIONS : contains
    WORKSPACES ||--o{ QUIZ_ATTEMPTS : records
    QUIZ_ATTEMPTS ||--o{ QUESTION_ATTEMPTS : includes
    QUESTIONS ||--o{ QUESTION_ATTEMPTS : referenced_by
```

The initial SQL migration is located at `migrations/0001_initial_schema.sql`. Workspace-specific credentials separate browser workspaces. The API uses parameterized SQL, input validation and rate limiting as baseline demo protections.

## Getting started

### Prerequisites

- A recent Node.js version compatible with Vite 8 (Node.js 22.12+ or a compatible newer release)
- pnpm
- Git
- A Google Gemini API key for live AI features
- A Cloudflare account and your own D1 database for cloud deployment

### Local development

```bash
git clone https://github.com/AbreyMargaret/StudySyncAi.git
cd StudySyncAi
pnpm install
```

Create a `.env` file in the project root with the following variables:

```dotenv
GEMINI_API_KEY=your_api_key_here
GEMINI_MODEL=gemini-3.1-flash-lite
API_PORT=3000
```

Use a model available to your Gemini account if the configured model is unavailable. Never commit real API keys or `.env` files.

Initialize the local D1 database and start the application:

```bash
pnpm exec wrangler d1 migrations apply studysync-db --local
pnpm dev
```

Open `http://localhost:8443`, or the URL printed by Vite. The health endpoint is available at `/api/health`.

On Windows PowerShell, use `pnpm.cmd` or `npx.cmd` if script execution policies block the corresponding commands.

### Type checking and build

```bash
pnpm exec tsc --noEmit
pnpm build
```

### Deploy to your own Cloudflare account

The public repository contains a D1 binding configuration for the team's deployment. To deploy independently, create your own D1 database, replace the database ID in `wrangler.jsonc`, and retain the `studysync_db` binding name. Choose an appropriate Worker name and rate-limiter namespace for your account.

```bash
pnpm exec wrangler login
pnpm exec wrangler d1 create studysync-db
```

After updating the configuration:

```bash
pnpm exec wrangler types
pnpm exec wrangler d1 migrations apply studysync-db --remote
pnpm exec wrangler secret put GEMINI_API_KEY
pnpm build
pnpm exec wrangler deploy
```

Enter the key only at the secret prompt. Do not place it in the Wrangler configuration or frontend source code.

## How to try the project

1. Open the [live demo](https://studysync-ai-preview.studysync-ai-team.workers.dev/).
2. Create a subject and topic in the Learning Library.
3. Paste non-sensitive sample study notes or upload a supported learning material and assign it to the topic.
4. In AI Quizzes, select the topic and source material, generate questions, and record your confidence before starting an assessment.
5. Complete the quiz and examine the results and confidence gap.
6. Generate additional questions and try Unanswered First or Review Mistakes to see how question selection responds to previous attempts.
7. Explore Teach-Back, Performance Analytics and the Adaptive Study Planner.

## Educational foundations

The project draws on established learning principles. These publications support the design rationale, not a claim that StudySync AI itself has been proven to improve grades or learning outcomes.

- **Retrieval practice and distributed practice:** Dunlosky et al. (2013), [Improving Students' Learning With Effective Learning Techniques](https://doi.org/10.1177/1529100612453266). Informs quizzes and distributed study planning.
- **Self-explanation:** Bisra et al. (2018), [Inducing Self-Explanation: A Meta-Analysis](https://doi.org/10.1007/s10648-018-9434-x). Informs Teach-Back practice.
- **Confidence and corrective feedback:** Butterfield & Metcalfe (2001), [Errors Committed With High Confidence Are Hypercorrected](https://doi.org/10.1037/0278-7393.27.6.1491). Informs misconception review and confidence calibration.
- **Self-regulated learning:** Zimmerman (2002), [Becoming a Self-Regulated Learner: An Overview](https://doi.org/10.1207/S15430421TIP4102_2). Informs planning, progress monitoring and reflection.
- **Sleep and academic performance:** Okano et al. (2019), [Sleep Quality, Duration, and Consistency Are Associated With Better Academic Performance in College Students](https://doi.org/10.1038/s41539-019-0055-z). Informs wellness-aware scheduling.

## AI attribution and team contributions

Google Gemini is integrated into the application for quiz generation, material/topic extraction and Teach-Back feedback. Google AI Studio and Figma Make assisted prototyping, and ChatGPT assisted with development guidance, troubleshooting and documentation. The team integrated, adapted and tested the application, including its deterministic learning algorithms, frontend workflows, API routes and deployment.

| Team member | Contribution |
| --- | --- |
| Abrey | AI and application integration, quiz logic and question rotation, topic management, Cloudflare deployment, D1 persistence and testing |
| Hania | UI/UX design and frontend interface |
| Maximilian | Adaptive scheduling and backend development |

## Testing and verification

The team manually tested quiz generation and scoring, Teach-Back, PDF extraction, adaptive scheduling, question rotation, topic editing/deletion and browser persistence. Local and remote D1 queries confirmed question and quiz-attempt records were stored successfully. These are functional tests, not formal educational efficacy or comprehensive security evaluations.

## Limitations and future work

- AI-generated questions and feedback may contain errors and should be checked against learning materials.
- TXT and PDF text workflows have been tested. Full DOCX, PPTX, MP3 and MP4 processing is not yet verified.
- Original binary files are not persistently stored in the cloud. Cloudflare R2 is a future enhancement.
- D1 synchronization is currently write-oriented; full account authentication, cloud restoration and cross-device access are not implemented.
- Question rotation uses completed local quiz history and question IDs; it does not guarantee semantic deduplication or implement a validated spaced-repetition algorithm.
- The public prototype has bounded synchronization limits and basic abuse protection, not comprehensive production security. Use non-sensitive demonstration materials.
- Hono migration, improved synchronization, and formal evaluation with students are future work.

## Acknowledgments

Built for the STEM2Connect AI Hackathon 2026 using Google Gemini, Cloudflare and open-source web development tools.
