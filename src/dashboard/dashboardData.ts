import {
  getAllCandidateProfiles,
} from "../database/candidateProfileRepository.js";

import {
  getAllJobs,
} from "../database/jobRepository.js";

import {
  getJobMatchesByCandidate,
} from "../database/jobMatchRepository.js";

import {
  getRecentScanHistory,
} from "../database/scanHistoryRepository.js";

import {
  getLatestCheckpointByWorkflow,
} from "../database/checkpointRepository.js";

import {
  getAllSources,
} from "../database/sourceRepository.js";

export function getDashboardData(candidateId?: string) {
  const candidates = getAllCandidateProfiles();

  const selectedCandidate =
    candidates.find((candidate) => candidate.id === candidateId) ??
    candidates[0];

  const jobs = getAllJobs();
  const sources = getAllSources();
  const scanHistory = getRecentScanHistory(10);
  const agentWorkflows = [
    "job-scanner",
    "job-intelligence",
    "job-maintenance",
    "developer-diagnostics",
    "developer-repair",
  ] as const;

  const agents = agentWorkflows.map((workflowName) => {
    const checkpoint =
      getLatestCheckpointByWorkflow(workflowName);

    if (!checkpoint) {
      return {
        workflowName,
        status: "not_run" as const,
        currentStep: undefined,
        startedAt: undefined,
        updatedAt: undefined,
        completedAt: undefined,
        error: undefined,
      };
    }

    return {
      workflowName: checkpoint.workflowName,
      status: checkpoint.status,
      state: checkpoint.state ?? {},
      currentStep: checkpoint.currentStep,
      startedAt: checkpoint.startedAt,
      updatedAt: checkpoint.updatedAt,
      completedAt: checkpoint.completedAt,
      error: checkpoint.error,
    };
  });


  const matches = selectedCandidate
    ? getJobMatchesByCandidate(selectedCandidate.id)
    : [];

  const jobsById = new Map(
    jobs.map((job) => [job.id, job]),
  );

  const matchedJobs = matches
    .map((match) => ({
      ...match,
      job: jobsById.get(match.jobId),
    }))
    .filter((item) => item.job !== undefined);

  const now = Date.now();
  const seventyTwoHours = 72 * 60 * 60 * 1000;

  const urgentJobs = matchedJobs.filter(({ job }) => {
    if (!job || !job.deadline) return false;

    const deadline = new Date(job.deadline).getTime();

    return (
      Number.isFinite(deadline) &&
      deadline >= now &&
      deadline - now <= seventyTwoHours
    );
  });

  const highFitJobs = matchedJobs.filter(
    (item) => item.overallScore >= 85,
  );

  const worthWatchingJobs = matchedJobs.filter(
    (item) =>
      item.overallScore >= 70 &&
      item.overallScore < 85,
  );

  return {
    generatedAt: new Date().toISOString(),

    candidates,
    selectedCandidate: selectedCandidate ?? null,

    summary: {
      totalJobs: jobs.filter((job) => job.isActive).length,
      totalMatches: matchedJobs.length,
      urgentJobs: urgentJobs.length,
      highFitJobs: highFitJobs.length,
      worthWatchingJobs: worthWatchingJobs.length,
      totalCandidates: candidates.length,
    },

    jobs: matchedJobs.map(({ job, ...match }) => ({
      ...job!,
      match,
      category:
        match.overallScore >= 85
          ? "high_fit"
          : match.overallScore >= 70
            ? "worth_watching"
            : "below_threshold",
      isUrgent: urgentJobs.some(
        (item) => item.job?.id === job!.id,
      ),
    })),

    agents,

    scanHistory,

    sources: sources.map((source) => ({
      ...source,
      health:
        source.consecutiveFailures > 0
          ? "degraded"
          : source.enabled
            ? "healthy"
            : "disabled",
    })),
  };
}
