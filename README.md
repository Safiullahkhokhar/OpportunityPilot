# OpportunityPilot

**Autonomous AI-Powered Job Discovery & Intelligence Platform**

OpportunityPilot is an autonomous job intelligence platform designed to discover job opportunities, evaluate candidate-job compatibility, identify relevant opportunities, and continuously monitor its own operations through a multi-agent architecture.

The platform combines job discovery, AI-assisted intelligence, candidate matching, automated maintenance, developer diagnostics, and workflow recovery into one system.

Built for the **Night Shift Hackathon**.

---

## The Problem

Job seekers often spend hours searching multiple platforms, reviewing irrelevant vacancies, checking eligibility requirements, and comparing opportunities against their skills.

OpportunityPilot aims to reduce this manual effort by providing an automated job discovery and intelligence workflow.

## Key Features

- **Automated Job Discovery:** Collects opportunities from configured job sources.
- **Job Validation:** Normalizes job information, validates records, and detects duplicates.
- **Candidate Profiling:** Stores candidate skills, experience, education, and preferences.
- **Intelligent Job Matching:** Evaluates compatibility using required skills, preferred skills, experience, and education.
- **Eligibility Evaluation:** Identifies potential eligibility issues and skill gaps.
- **Opportunity Classification:** Groups jobs into High Fit, Worth Watching, and Below Threshold categories.
- **Urgency Detection:** Identifies opportunities based on available application deadlines.
- **Autonomous Agent Workflows:** Uses specialized agents to coordinate discovery, intelligence, and maintenance.
- **Checkpoint and Recovery:** Tracks workflow progress and supports recovery of unfinished operations.
- **Developer Diagnostics:** Inspects system issues and supports automated repair attempts.
- **Monitoring Dashboard:** Provides job intelligence, agent status, scan history, and source health.
- **Persistent Storage:** Uses SQLite to retain jobs, candidate profiles, matches, and execution history.

## Multi-Agent Architecture

OpportunityPilot uses Future AGI Omega for agent orchestration and Tirion for developer diagnostics and repair workflows.

### Core Agents

| Agent | Responsibility |
|---|---|
| Job Scanner | Discovers, validates, and stores job opportunities. |
| Job Intelligence | Evaluates jobs and generates candidate-job matches. |
| Job Maintenance | Maintains data quality and system records. |
| Developer Diagnostics | Inspects system execution and identifies potential problems. |
| Developer Repair | Attempts to diagnose and repair detected development issues through Tirion. |
| Morning Reporter | Produces a system summary and operational report. |

### Workflow Overview

1. Job Scanner collects opportunities from configured sources.
2. Job records are validated, normalized, and stored.
3. Job Intelligence evaluates opportunities against the candidate profile.
4. Matching results are classified according to compatibility scores.
5. Job Maintenance handles ongoing data maintenance.
6. Developer Diagnostics monitors system execution.
7. Developer Repair can attempt to address identified issues.
8. The Morning Reporter summarizes operational activity.

Workflow checkpoints support tracking and recovery of unfinished operations.

## Job Matching System

OpportunityPilot evaluates candidate-job compatibility using a weighted scoring model.

| Matching factor | Weight |
|---|---:|
| Required skills | 60% |
| Preferred skills | 15% |
| Experience | 15% |
| Education | 10% |
| **Total** | **100%** |

The matching engine produces compatibility scores and classifies opportunities into:

- **High Fit:** Strong candidate-job compatibility.
- **Worth Watching:** Potentially relevant opportunities that may require further review.
- **Below Threshold:** Opportunities that do not meet the configured matching threshold.

The system also supports skill-gap analysis and eligibility evaluation.

## Technology Stack

| Technology | Purpose |
|---|---|
| Node.js 22 | Runtime environment |
| TypeScript | Application development |
| SQLite | Persistent database |
| Future AGI Omega SDK | Agent orchestration and workflows |
| Tirion CLI | Developer diagnostics and repair integration |
| HTML, CSS, JavaScript | Web dashboard |
| Vitest | Automated testing |
| GitHub Actions | Unattended cloud execution |

## Job Discovery Sources

The project includes integrations for:

- Mock Job Source — development and testing.
- Remotive — remote job opportunities.
- Jobicy — remote job opportunities.

Available opportunities depend on source availability and successful data retrieval.

## Dashboard

OpportunityPilot includes an HTML dashboard that provides an operational overview of the platform.

Dashboard capabilities include:

- Active jobs and matched jobs.
- High-fit opportunities.
- Agent execution status.
- Scan history and results.
- Job source health.
- System activity and Morning Report.

Run the application locally and open:

`http://localhost:3000`

## Autonomous Scheduling

OpportunityPilot supports a configurable autonomous scheduler.

The local default configuration is:

- Duration: 6 hours.
- Interval: 60 minutes.

The scheduler can also receive duration and interval overrides through environment variables.

```bash
OPPORTUNITYPILOT_DURATION_MS=20700000
OPPORTUNITYPILOT_INTERVAL_MS=3600000
```

The GitHub Actions workflow uses a 5-hour-45-minute application duration to leave time for setup and shutdown within the six-hour GitHub-hosted runner limit.

### GitHub Actions

The repository includes a manually triggered workflow:

`.github/workflows/opportunitypilot.yml`

It performs the following operations:

1. Checks out the repository.
2. Sets up Node.js.
3. Installs Tirion CLI.
4. Configures Gemini authentication using a GitHub Actions Secret.
5. Installs project dependencies.
6. Builds the TypeScript project.
7. Runs OpportunityPilot.
8. Uploads execution logs and the SQLite database as workflow artifacts.

The GitHub-hosted execution is independent of the developer's local computer.

**Security:** Configure the `TIRION_GOOGLE_KEY` repository secret in GitHub Actions. Never commit API keys or credentials to the repository.

## Installation

### Requirements

- Node.js 22 or later.
- npm.
- Git.
- Linux, WSL Ubuntu, or another supported environment.

### Clone the Repository

```bash
git clone https://github.com/Safiullahkhokhar/OpportunityPilot.git
cd OpportunityPilot
```

### Install Dependencies

```bash
npm install
```

### Configure Environment

Copy the example configuration:

```bash
cp .env.example .env
```

Adjust the configuration according to your environment.

Do not commit `.env` or API credentials.

### Run the Application

Development mode:

```bash
npm run dev
```

Production-style application entry point:

```bash
npm start
```

Build the project:

```bash
npm run build
```

Run automated tests:

```bash
npm test
```

## Project Structure

```text
OpportunityPilot/
├── .github/
│   └── workflows/
│       └── opportunitypilot.yml
├── data/
├── public/
│   └── index.html
├── src/
│   ├── agents/
│   ├── dashboard/
│   ├── intelligence/
│   ├── maintenance/
│   ├── repositories/
│   ├── services/
│   └── index.ts
├── tests/
├── .env.example
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

*Directory descriptions are representative of the project organization.*

## Testing and Quality

The project uses Vitest for automated testing and TypeScript for static compilation.

Previously recorded verification:

- 236 automated tests passed.
- TypeScript build completed successfully.
- SonarCloud quality ratings reached A across the reported categories.

These results describe previous verification runs and should be rechecked against the final submission commit.

## Current Development Status

Implemented:

- Job discovery and data processing.
- Candidate profiles and matching engine.
- SQLite persistence.
- Multi-agent orchestration.
- Dashboard and operational reporting.
- Scheduler and workflow checkpoints.
- GitHub Actions execution workflow.
- Developer diagnostics and repair integration.

Under verification:

- Complete unattended cloud execution.
- Recovery following interrupted execution.
- Successful autonomous developer repair using Tirion and Gemini.
- Full end-to-end reliability across the autonomous workflow.

## Future Improvements

- Expand job discovery sources.
- Improve matching accuracy and ranking.
- Enhance recovery and fault tolerance.
- Improve developer self-repair reliability.
- Add richer job intelligence and reporting.
- Improve dashboard analytics and monitoring.

## Project Information

**Project:** OpportunityPilot
**Category:** Autonomous AI Agents / Job Intelligence
**Development:** Individual hackathon project
**Repository:** https://github.com/Safiullahkhokhar/OpportunityPilot

---

*OpportunityPilot — Discover opportunities. Understand compatibility. Automate job intelligence.*
