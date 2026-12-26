import assert from "node:assert/strict";
import {
  findStage,
  FIRST_TICKET_STAGE,
  isLeadStage,
  isRetiredStage,
  leadStages,
  pipelineStages,
  retiredStages,
  retiredStagesInUse,
  ticketStages,
} from "./constants/pipelineStages";
import { columnGroups } from "./constants/pipelineGroups";

assert.deepEqual(ticketStages.map((s) => s.label), [
  "Inquiry", "Quotation", "Ongoing", "Production", "Manufacturing",
  "Ready To Dispatch", "Installation", "Site Completed", "Cancel Order",
]);
assert.deepEqual(leadStages.map((s) => s.label), ["Website Inquiry", "Upcoming Inquiry"]);
assert.equal(ticketStages[0].key, FIRST_TICKET_STAGE);
assert.deepEqual(columnGroups.flatMap((g) => g.stages.map((s) => s.key)), ticketStages.map((s) => s.key));

const keys = [...pipelineStages, ...retiredStages].map((s) => s.key);
assert.equal(new Set(keys).size, 15);
assert.equal(retiredStages.some((r) => pipelineStages.some((s) => s.key === r.key)), false);

assert.equal(findStage("design")?.label, "Design");
assert.equal(findStage("nope"), undefined);
assert.deepEqual(["design", "onsite-measurements", "services", "onsite-marking"].map(isRetiredStage), [true, true, true, false]);
assert.deepEqual(["website-inquiry", "inquiry-in-process"].map(isLeadStage), [true, false]);
assert.deepEqual(retiredStagesInUse([{ stage: "quotation" }, { stage: "services" }]).map((s) => s.key), ["services"]);

console.log("pipeline-stages: ok");
