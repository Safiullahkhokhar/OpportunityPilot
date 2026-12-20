# OpportunityPilot

**Autonomous Job Discovery & Intelligence System**

OpportunityPilot discovers job opportunities, evaluates candidate-job compatibility, and monitors results through a web dashboard.

## Features

- Job discovery through configured job sources.
- Job validation, normalization, and duplicate detection.
- Candidate profile management.
- Intelligent matching based on skills, experience, and education.
- Eligibility evaluation and skill-gap analysis.
- High Fit, Worth Watching, and Below Threshold classifications.
- Urgent opportunity identification based on application deadlines.
- Scanner, Intelligence, and Maintenance agents.
- Workflow checkpoints and recovery mechanisms.
- Six-hour autonomous scheduling.
- HTML dashboard with job intelligence and source health.
- SQLite persistent storage.

## Technology Stack

- Node.js 22+
- TypeScript
- SQLite
- Vitest
- Future AGI Omega SDK
- HTML, CSS, and JavaScript

## Requirements

- Node.js 22 or later
- npm
- Linux, WSL Ubuntu, or another supported environment

## Installation

Clone the repository:

```bash
git clone YOUR_REPOSITORY_URL
cd OpportunityPilot
npm install
```

## Configuration

Copy `.env.example` to `.env` and adjust settings if needed.

## Run

Start the application:

```bash
npm run dev
```

Build the project:

```bash
npm run build
```

Run automated tests:

```bash
npm test
```

## Dashboard

After starting the application, open:

`http://localhost:3000`

## Project Status

OpportunityPilot is under active development as a hackathon project.
