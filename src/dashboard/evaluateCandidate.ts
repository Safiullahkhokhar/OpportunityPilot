
import { initializeDatabase } from "../database/schema.js";
import { closeDatabase } from "../database/connection.js";
import { getAllJobs } from "../database/jobRepository.js";
import { getCandidateProfileById } from "../database/candidateProfileRepository.js";
import { evaluateJobForCandidate } from "../intelligence/evaluationEngine.js";

const candidateId = "safiullah-khokhar";

function main(): void {
  try {
    initializeDatabase();

    const candidate = getCandidateProfileById(candidateId);

    if (!candidate) {
      throw new Error("Candidate profile not found.");
    }

    const jobs = getAllJobs();

    console.log("======================================");
    console.log(" OPPORTUNITYPILOT JOB EVALUATION");
    console.log("======================================");
    console.log("Candidate:", candidate.displayName);
    console.log("Jobs found:", jobs.length);
    console.log("");

    let evaluated = 0;
    let failed = 0;

    for (const job of jobs) {
      try {
        const result = evaluateJobForCandidate(candidateId, job.id);

        if (result.status === "evaluated") {
          evaluated++;

          console.log(
            `[${result.match.overallScore}%] ${job.title} - ${job.company}`,
          );
        } else {
          failed++;
          console.log(`Could not evaluate job: ${job.title}`);
        }
      } catch (error) {
        failed++;

        console.error(
          `Evaluation failed for ${job.title}:`,
          error instanceof Error ? error.message : String(error),
        );
      }
    }

    console.log("");
    console.log("======================================");
    console.log(" EVALUATION SUMMARY");
    console.log("======================================");
    console.log("Successfully evaluated:", evaluated);
    console.log("Failed evaluations:", failed);
  } finally {
    closeDatabase();
  }
}

main();
