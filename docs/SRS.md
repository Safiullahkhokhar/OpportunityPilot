# OpportunityPilot
## Software Requirements Specification (SRS)

**Document Version:** 1.2
**Project Version:** 0.1.0
**Project Type:** Autonomous Job Discovery and Intelligence System
**Status:** Active Development
**License:** ISC
**Last Updated:** December 2026

---

## 1. Introduction

### 1.1 Purpose

OpportunityPilot is an autonomous job discovery and intelligence system designed to collect job opportunities, evaluate candidate-job compatibility, identify skill gaps, and present useful results through a web dashboard.

The system aims to reduce the manual effort involved in searching for employment opportunities and assessing whether a job matches a candidate's qualifications.

### 1.2 Project Objectives

The main objectives are to:

- Automate job discovery from configured sources.
- Normalize and validate collected job information.
- Identify duplicate job listings.
- Maintain candidate profiles.
- Evaluate compatibility between candidates and job opportunities.
- Identify eligibility concerns and missing skills.
- Persist job information and evaluation results.
- Recover unfinished agent workflows.
- Provide a dashboard for monitoring opportunities and system activity.
- Perform automated project health and developer diagnostics.

### 1.3 Intended Audience

This document is intended for:

- Project developers.
- Hackathon evaluators.
- Software engineers.
- Future contributors.
- Technical reviewers and maintainers.

---

## 2. Project Scope

### 2.1 Included Features

OpportunityPilot currently focuses on employment opportunities.

Its scope includes:

1. Job discovery.
2. Job data processing and validation.
3. Duplicate detection.
4. Candidate profile management.
5. Job matching and scoring.
6. Eligibility evaluation.
7. Skill-gap analysis.
8. Persistent SQLite storage.
9. Agent workflow execution and recovery.
10. Periodic scanning.
11. Web dashboard.
12. Developer diagnostics and health checks.

### 2.2 Excluded Features

The following are outside the current implemented scope:

- Scholarship discovery.
- Automatic job application submission.
- Automatic creation of candidate accounts on external platforms.
- Guaranteed access to every job platform.
- Recruitment and applicant tracking for employers.
- Automated interview scheduling.

The system identifies opportunities and supports candidate decision-making. It does not submit applications on the candidate's behalf.

---

## 3. System Overview

### 3.1 General Description

OpportunityPilot uses a multi-agent architecture built around the Future AGI Omega SDK.

Its primary workflow consists of three agents:

1. Scanner Agent
2. Intelligence Agent
3. Maintenance Agent

An orchestrator coordinates their execution and uses a recovery manager to inspect unfinished workflows.

The application uses SQLite for persistent storage and an HTML, CSS, and JavaScript dashboard for user interaction.

### 3.2 High-Level Workflow

1. The Scanner Agent retrieves jobs from configured sources.
2. Retrieved records are normalized and validated.
3. Duplicate listings are identified.
4. Valid job records are stored in SQLite.
5. The Intelligence Agent evaluates jobs against candidate profiles.
6. Matching results and skill-gap information are persisted.
7. The Maintenance Agent performs system health checks.
8. The dashboard displays available job intelligence and system information.

Before executing an agent, the orchestrator checks for unfinished workflows and attempts recovery where appropriate.

If an earlier stage fails, dependent stages are not executed.

### 3.3 System Architecture

The architecture consists of the following layers:

| Layer | Responsibility |
|---|---|
| Data Sources | Retrieve job listings |
| Source Processing | Normalize, validate, and deduplicate jobs |
| Agent Layer | Coordinate discovery, intelligence, and maintenance |
| Intelligence Layer | Calculate compatibility and analyze skill gaps |
| Database Layer | Persist jobs, candidates, matches, and checkpoints |
| Dashboard Layer | Display job intelligence and system status |
| Diagnostics Layer | Verify builds, tests, Git status, and health |

---

## 4. Technology Stack

| Technology | Purpose |
|---|---|
| Node.js 22+ | Runtime environment |
| TypeScript | Application development |
| Future AGI Omega SDK | Agent and workflow orchestration |
| Future AGI Omega Core | Agent runtime infrastructure |
| Future AGI Omega Memory | Memory-related runtime dependency |
| SQLite | Persistent database |
| Vitest | Automated testing |
| HTML | Dashboard structure |
| CSS | Dashboard styling |
| JavaScript | Dashboard interactions |
| npm | Package and dependency management |

---

## 5. Functional Requirements

### 5.1 Job Discovery

**FR-01:** The system shall support configurable job sources.

**FR-02:** The current implementation shall support a mock job source and a Remotive job source.

**FR-03:** The scanner shall retrieve job records from enabled sources.

**FR-04:** The system shall track source scanning results.

**FR-05:** The system shall record source errors and scan statistics.

### 5.2 Job Data Processing

**FR-06:** The system shall normalize job records into a common data structure.

**FR-07:** The system shall validate job information before persistence.

**FR-08:** The system shall identify duplicate and potential duplicate listings.

**FR-09:** The system shall retain source information and job discovery timestamps.

**FR-10:** The system shall support active and inactive job records.

### 5.3 Job Information

Each normalized job record may contain:

- Job title.
- Company name.
- Job description.
- Application URL.
- Required skills.
- Preferred skills.
- Minimum and maximum experience.
- Education requirements.
- Country and city.
- Candidate location information.
- Work mode.
- Employment type.
- Salary information.
- Posting date.
- Application deadline.
- First discovery timestamp.
- Last checked timestamp.
- Source metadata.

Supported work modes:

- Remote
- Hybrid
- Onsite
- Unknown

Supported employment types:

- Full-time
- Part-time
- Contract
- Internship
- Temporary
- Unknown

### 5.4 Candidate Profile Management

**FR-11:** The system shall store candidate profiles.

**FR-12:** Candidate profiles shall contain career, education, skills, and location information.

**FR-13:** The system shall support preferred job titles.

**FR-14:** The system shall support candidate work-mode and employment-type preferences.

**FR-15:** Candidate profiles shall include a configurable minimum match score.

Candidate profile attributes include:

- Display name.
- Target job titles.
- Career level.
- Years of experience.
- Skills.
- Highest education level.
- Field of study.
- Institution.
- Graduation year.
- Current country and city.
- Eligible countries.
- Relocation preference.
- Preferred work modes.
- Preferred employment types.
- Minimum match score.

Supported career levels:

- Entry
- Junior
- Mid
- Senior
- Lead

### 5.5 Job Matching and Scoring

**FR-16:** The system shall evaluate a job against a candidate profile.

**FR-17:** The system shall calculate a compatibility score.

**FR-18:** The system shall provide an explainable score breakdown.

The current scoring model uses these weights:

| Evaluation Criterion | Weight |
|---|---:|
| Required Skills | 60% |
| Preferred Skills | 15% |
| Experience | 15% |
| Education | 10% |
| **Total** | **100%** |

Only criteria with sufficient available information contribute to the final score. The score is normalized using the total weight of evaluated criteria.

The evaluation engine shall also identify criteria that could not be evaluated and record relevant warnings.

### 5.6 Eligibility Evaluation

**FR-19:** The system shall evaluate job eligibility separately from compatibility scoring.

**FR-20:** The system shall support the following eligibility results:

- Eligible
- Ineligible
- Review

**FR-21:** The system shall provide warnings when eligibility information is incomplete or requires further review.

### 5.7 Skill-Gap Analysis

**FR-22:** The system shall compare candidate skills with job requirements.

**FR-23:** The system shall identify matched skills.

**FR-24:** The system shall identify missing required and preferred skills.

**FR-25:** The system shall store skill-gap analysis with the corresponding job evaluation.

### 5.8 Persistent Storage

**FR-26:** The system shall use SQLite for persistent application data.

**FR-27:** The system shall store source information, jobs, scan history, checkpoints, candidate profiles, and job matches.

**FR-28:** The system shall support retrieving job matches by candidate and by job.

**FR-29:** The system shall update the latest evaluation for an existing candidate-job pair.

**FR-30:** The database shall support schema initialization and the implemented candidate-location migration.

### 5.9 Agent Orchestration

**FR-31:** The system shall coordinate Scanner, Intelligence, and Maintenance agents.

**FR-32:** The orchestrator shall execute agents in the required sequence.

**FR-33:** The system shall inspect unfinished workflows before starting new work.

**FR-34:** The recovery manager shall attempt to recover unfinished workflows.

**FR-35:** Failed upstream stages shall prevent dependent stages from executing.

### 5.10 Scheduling

**FR-36:** The application shall support periodic execution through its scheduler.

**FR-37:** The scheduler shall invoke the orchestrated workflow.

**FR-38:** The system shall report execution results and scheduling status.

### 5.11 Web Dashboard

**FR-39:** The application shall provide an HTML-based dashboard.

**FR-40:** The dashboard shall present job intelligence and relevant system information.

**FR-41:** The dashboard shall communicate with the backend through HTTP API endpoints.

**FR-42:** The dashboard shall provide a Developer Diagnostics action.

### 5.12 Developer Diagnostics

**FR-43:** The system shall provide a developer diagnostics workflow.

**FR-44:** The diagnostic runner shall execute:

1. TypeScript production build.
2. Automated test suite.
3. Git working-tree status check.

**FR-45:** The diagnostic runner shall capture command output, execution duration, and status.

**FR-46:** The diagnostic runner shall support execution timeouts.

**FR-47:** The dashboard shall display diagnostic results, including passed, failed, timed-out, and error statuses.

---

## 6. Non-Functional Requirements

### 6.1 Reliability

- The system should handle individual job-source failures without corrupting existing records.
- Workflow checkpoints should support recovery.
- Database operations should preserve data consistency.
- Agent failures should be reported clearly.

### 6.2 Performance

- Job processing should support multiple records efficiently.
- Database queries should use appropriate indexes.
- Dashboard responses should remain reasonably responsive.
- Diagnostic command output should be bounded.

### 6.3 Maintainability

- Application logic should be organized into separate modules.
- Agent responsibilities should remain clearly separated.
- Database access should use repository modules.
- Automated tests should cover important application behavior.

### 6.4 Scalability

- Additional job sources should be integrable through the source abstraction.
- Matching criteria should be maintainable and extensible.
- Database and application modules should support future expansion.

### 6.5 Security

- Environment-specific configuration should be kept outside source control.
- Secrets should not be committed to the public repository.
- External job information should be treated as untrusted input.
- Dashboard and backend operations should validate incoming data.
- Diagnostic operations should be limited to the intended local application environment.

### 6.6 Compatibility

The application targets:

- Node.js 22 or later.
- npm.
- Linux environments.
- Ubuntu through Windows Subsystem for Linux (WSL).

---

## 7. Database Design

The current SQLite database contains six primary tables.

| Table | Purpose |
|---|---|
| `sources` | Job source configuration and source health |
| `jobs` | Normalized job records |
| `scan_history` | Source scanning history and statistics |
| `checkpoints` | Agent workflow execution and recovery state |
| `candidate_profiles` | Candidate profile information |
| `job_matches` | Candidate-job evaluation results |

### 7.1 Relationships

- Each job references its source.
- Each job match references a candidate profile.
- Each job match references a job.
- Candidate-job pairs are uniquely identified.
- Candidate and job deletion can cascade to associated match records.

### 7.2 Indexing

Indexes are maintained for frequently accessed fields, including:

- Job source.
- Company and title.
- Active job status.
- Source scan history.
- Workflow checkpoint status.
- Candidate match scores.
- Job match retrieval.

---

## 8. Agent Architecture

### 8.1 Scanner Agent

Responsibilities:

- Coordinate configured job sources.
- Retrieve job listings.
- Normalize incoming records.
- Validate job data.
- Detect duplicates.
- Persist valid job information.
- Record scan results and failures.

### 8.2 Intelligence Agent

Responsibilities:

- Retrieve candidate profiles.
- Evaluate relevant jobs.
- Calculate match scores.
- Evaluate eligibility.
- Analyze skill gaps.
- Persist evaluation results.
- Report evaluation failures.

### 8.3 Maintenance Agent

Responsibilities:

- Perform application health checks.
- Inspect system status.
- Report maintenance results.
- Support operational monitoring.

### 8.4 Recovery Manager

The recovery manager inspects unfinished workflows for the Scanner, Intelligence, and Maintenance agents.

It attempts to resume or recover work using persisted workflow checkpoints.

### 8.5 Orchestrator

The orchestrator coordinates the three main agents.

The execution sequence is:

**Scanner → Intelligence → Maintenance**

The orchestrator checks recovery state before starting each stage and prevents downstream execution when a required upstream stage fails.

---

## 9. External Interfaces

### 9.1 Job Sources

The current implementation includes:

- Mock Job Source.
- Remotive Job Source.

Additional sources may be integrated in future versions.

### 9.2 Dashboard Interface

The dashboard is delivered through the application's HTTP server.

It communicates with backend endpoints to retrieve information and initiate supported actions.

### 9.3 Developer Diagnostics Interface

The dashboard provides a POST endpoint for running Developer Diagnostics:

`/api/developer-diagnostics`

The endpoint invokes the diagnostics agent and returns its execution result.

---

## 10. Testing and Quality Assurance

OpportunityPilot uses Vitest for automated testing.

The test suite covers major areas, including:

- Agent execution.
- Workflow recovery.
- Database repositories.
- Job sources.
- Data normalization.
- Duplicate detection.
- Candidate evaluation.
- Skill matching.
- Eligibility.
- Dashboard behavior.
- Scheduling.
- Developer diagnostics.

The verified project test result at the time of this document revision is:

- **32 test files passed**
- **230 tests passed**

The TypeScript build has also been verified successfully.

These results describe the tested development version and are not a guarantee of future releases.

---

## 11. Current Limitations

The current implementation is an actively developed hackathon project.

Known scope limitations include:

- Job discovery is limited to configured sources.
- External source availability may affect discovery.
- Job information depends on the quality of source data.
- Matching accuracy depends on candidate profile completeness and job requirements.
- Eligibility results may require manual verification.
- The system does not automatically submit job applications.
- The system does not guarantee that a discovered job is still accepting applications.

Users should verify important job details on the original application website.

---

## 12. Future Enhancements

Potential future development includes:

- Additional job-source integrations.
- More advanced candidate-job ranking.
- Improved location and work-authorization matching.
- Enhanced dashboard filtering and analytics.
- Better job freshness and deadline monitoring.
- Candidate notifications and reports.
- Expanded system observability.
- Deployment and production-readiness improvements.

Future enhancements are proposals and are not represented as completed functionality.

---

## 13. Conclusion

OpportunityPilot provides an extensible foundation for autonomous job discovery and candidate-job intelligence.

By combining multi-agent orchestration, job-data processing, explainable matching, skill-gap analysis, persistent storage, and developer diagnostics, the system aims to make employment opportunity discovery more organized and efficient.

The architecture is designed to support additional sources, improved intelligence capabilities, and future integrations while maintaining modularity, testability, and reliability.

---

**End of Document**