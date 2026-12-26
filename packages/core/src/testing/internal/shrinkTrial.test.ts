import { shrinkTrial } from "src/testing/internal/shrinkTrial";
import type { Fault } from "src/types/internal/Fault";
import type { Finding } from "src/types/internal/Finding";
import type { Trial } from "src/types/internal/Trial";
import type { TrialRunner } from "src/types/internal/TrialRunner";
import { expect, test } from "vitest";

const slowDisk: Fault = { part: "disk", kind: "is slow" };
const lateDisk: Fault = { part: "disk", kind: "ends late" };
const lateJobs: Fault = { part: "jobs", kind: "ends late" };
const finding: Finding = { part: "http", what: "breaks", why: "no disk" };

/** An app where `http` breaks when that is so, and never ends well. */
const breaksWhen =
  (isBroken: (trial: Trial) => boolean): TrialRunner =>
  async (trial) => ({
    first: { status: "ready", without: [] },
    broken: isBroken(trial) ? [{ part: "http", why: "no disk" }] : [],
    problems: [{ part: "http", error: new Error("jobs still run") }],
  });

test("leaves out whatever it does not take, and an early end too", async () => {
  const run = breaksWhen(({ faults }) => faults.includes(slowDisk));
  const trial = { faults: [lateJobs, slowDisk], isCutShort: true };

  expect(await shrinkTrial(trial, finding, run)).toEqual({
    faults: [slowDisk],
    isCutShort: false,
  });
});

test("keeps two that it takes together", async () => {
  const run = breaksWhen(
    ({ faults }) => faults.includes(slowDisk) && faults.includes(lateDisk),
  );

  const trial = { faults: [slowDisk, lateJobs, lateDisk], isCutShort: false };

  expect(await shrinkTrial(trial, finding, run)).toEqual({
    faults: [slowDisk, lateDisk],
    isCutShort: false,
  });
});

test("keeps an early end that it takes", async () => {
  const run = breaksWhen(({ isCutShort }) => isCutShort);
  const trial = { faults: [lateJobs, slowDisk], isCutShort: true };

  expect(await shrinkTrial(trial, finding, run)).toEqual({
    faults: [],
    isCutShort: true,
  });
});

test("does not take another fault of the same part for this one", async () => {
  const run = breaksWhen(({ faults }) => faults.length === 2);
  const trial = { faults: [lateJobs, slowDisk], isCutShort: false };

  expect(await shrinkTrial(trial, finding, run)).toEqual(trial);
});
