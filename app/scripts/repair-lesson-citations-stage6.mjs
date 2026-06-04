// Repair generated lesson claims using the Stage 6 judge report.
//
// For claim/source pairs rejected by the judge:
// - if the same claim has at least one supported source, keep only supported sources
// - if no source fully supported the claim, remove that claim
//
// This is intentionally conservative: it never rewrites legal text.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const here = path.dirname(fileURLToPath(import.meta.url));
const appRoot = path.resolve(here, "..");
const contentDir = path.join(appRoot, "data", "content");
const lessonsDir = path.join(contentDir, "generated_lessons", "lessons");
const reportPath = path.join(contentDir, "generated_lessons", "validation", "validation_report.json");
const repairReportPath = path.join(
  contentDir,
  "generated_lessons",
  "validation",
  "citation_repair_report.json",
);

const report = readJson(reportPath);
const byLesson = new Map();

for (const lesson of report.lessons ?? []) {
  const lessonRepair = {
    failed: new Map(),
    supported: new Map(),
  };

  for (const issue of lesson.issues ?? []) {
    if (issue.code !== "claim_not_supported_by_citation") continue;
    if (!lessonRepair.failed.has(issue.claim_index)) {
      lessonRepair.failed.set(issue.claim_index, new Set());
    }
    lessonRepair.failed.get(issue.claim_index).add(issue.source_id);
  }

  for (const warning of lesson.warnings ?? []) {
    if (warning.code !== "judge_supported_claim") continue;
    if (!lessonRepair.supported.has(warning.claim_index)) {
      lessonRepair.supported.set(warning.claim_index, new Set());
    }
    lessonRepair.supported.get(warning.claim_index).add(warning.source_id);
  }

  if (lessonRepair.failed.size) byLesson.set(lesson.lesson_id, lessonRepair);
}

const repairReport = {
  version: 1,
  generated_at: new Date().toISOString(),
  source_report: rel(reportPath),
  lesson_count: 0,
  repaired_claims: 0,
  removed_claims: 0,
  removed_source_ids: 0,
  lessons: [],
};

for (const [lessonId, lessonRepair] of byLesson.entries()) {
  const lessonPath = path.join(lessonsDir, `${lessonId}.json`);
  if (!fs.existsSync(lessonPath)) continue;

  const wrapper = readJson(lessonPath);
  const claims = wrapper.lesson?.claims;
  if (!Array.isArray(claims)) continue;

  const nextClaims = [];
  const lessonRecord = {
    lesson_id: lessonId,
    removed_claims: [],
    repaired_claims: [],
  };

  for (const [claimIndex, claim] of claims.entries()) {
    const failedSources = lessonRepair.failed.get(claimIndex);
    if (!failedSources) {
      nextClaims.push(claim);
      continue;
    }

    const supportedSources = lessonRepair.supported.get(claimIndex) ?? new Set();
    if (!supportedSources.size) {
      lessonRecord.removed_claims.push({
        claim_index: claimIndex,
        text: claim.text ?? "",
        removed_source_ids: Array.from(failedSources).sort(),
      });
      repairReport.removed_claims += 1;
      repairReport.removed_source_ids += failedSources.size;
      continue;
    }

    const originalSourceIds = Array.isArray(claim.source_ids) ? claim.source_ids.map(String) : [];
    const repairedSourceIds = originalSourceIds.filter((sourceId) => supportedSources.has(sourceId));
    const removedSourceIds = originalSourceIds.filter((sourceId) => !supportedSources.has(sourceId));

    nextClaims.push({
      ...claim,
      source_ids: repairedSourceIds,
    });
    lessonRecord.repaired_claims.push({
      claim_index: claimIndex,
      text: claim.text ?? "",
      kept_source_ids: repairedSourceIds,
      removed_source_ids: removedSourceIds,
    });
    repairReport.repaired_claims += 1;
    repairReport.removed_source_ids += removedSourceIds.length;
  }

  if (lessonRecord.removed_claims.length || lessonRecord.repaired_claims.length) {
    wrapper.lesson.claims = nextClaims;
    writeJson(lessonPath, wrapper);
    repairReport.lesson_count += 1;
    repairReport.lessons.push(lessonRecord);
  }
}

writeJson(repairReportPath, repairReport);

console.log(
  [
    `Repaired ${repairReport.repaired_claims} claims`,
    `Removed ${repairReport.removed_claims} unsupported claims`,
    `Removed ${repairReport.removed_source_ids} unsupported source references`,
    `Touched ${repairReport.lesson_count} lessons`,
    `Report: ${rel(repairReportPath)}`,
  ].join("\n"),
);

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8"));
}

function writeJson(filePath, value) {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  fs.writeFileSync(filePath, JSON.stringify(value, null, 2) + "\n", "utf8");
}

function rel(filePath) {
  return path.relative(appRoot, filePath);
}
