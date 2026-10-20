/**
 * Copyright 2020 EPAM Systems
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 * http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/** Per-app quality gate mock. Independent of release-track targets. */

export const DEFAULT_APP_QUALITY_GATE = {
  codeCoverage: 70,
  methodCoverage: 70,
  codeChangeCoverage: 75,
  changeMethodsCoverage: 70,
  minExecutedPercent: 80,
  minPassedPercent: 80,
  minTestsPassedPercent: 80,
}

const overrides = new Map()

function hashApp(appId) {
  let hash = 0
  const text = String(appId || "")
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 33 + text.charCodeAt(index)) >>> 0
  }
  return hash
}

export function mockAppReadings(appId) {
  const hash = hashApp(appId)
  return {
    codeChangeCoverage: 48 + (hash % 52),
    changeMethodsCoverage: 40 + ((hash >>> 3) % 60),
  }
}

function passedRatioPass(readings, minPercent) {
  const impacted = readings.impacted ?? 0
  if (impacted <= 0) {
    return true
  }
  return ((readings.passed ?? 0) / impacted) * 100 >= minPercent
}

function executedRatioPass(readings, minPercent) {
  const impacted = readings.impacted ?? 0
  if (impacted <= 0) {
    return true
  }
  const executed = Math.max(0, impacted - (readings.neverExecuted ?? 0))
  return (executed / impacted) * 100 >= minPercent
}

function withDefaultTargets(targets = {}) {
  return { ...DEFAULT_APP_QUALITY_GATE, ...targets }
}

export function getAppQualityGate(appId) {
  if (overrides.has(appId)) {
    const stored = overrides.get(appId)
    return { ...stored, targets: withDefaultTargets(stored.targets) }
  }
  return {
    set: true,
    targets: { ...DEFAULT_APP_QUALITY_GATE },
  }
}

/**
 * Real coverage percents against this app's targets.
 * Change checks are omitted when there is no baseline.
 * @param {string} appId
 * @param {{
 *   codeCoverage?: number | null,
 *   methodCoverage?: number | null,
 *   codeChangeCoverage?: number | null,
 *   changeMethodsCoverage?: number | null,
 *   neverExecuted?: number | null,
 *   impacted?: number | null,
 *   passed?: number | null,
 *   failed?: number | null,
 * }} readings
 * @param {{ includeChange?: boolean, gate?: { set: boolean, targets: object } }} [options]
 */
export function evaluateAppCoverageGate(appId, readings, options = {}) {
  const gate = options.gate ?? getAppQualityGate(appId)
  const targets = withDefaultTargets(gate.targets)
  const checks = [
    {
      key: "codeCoverage",
      pass: readings.codeCoverage != null && readings.codeCoverage >= targets.codeCoverage,
    },
    {
      key: "methodCoverage",
      pass: readings.methodCoverage != null && readings.methodCoverage >= targets.methodCoverage,
    },
    {
      key: "testsPassed",
      pass:
        (readings.testsExecuted ?? 0) <= 0 ||
        ((readings.testsPassed ?? 0) / readings.testsExecuted) * 100 >=
          (targets.minTestsPassedPercent ?? 80),
    },
  ]
  if (options.includeChange) {
    checks.push(
      {
        key: "codeChangeCoverage",
        pass:
          readings.codeChangeCoverage != null &&
          readings.codeChangeCoverage >= targets.codeChangeCoverage,
      },
      {
        key: "changeMethodsCoverage",
        pass:
          readings.changeMethodsCoverage != null &&
          readings.changeMethodsCoverage >= targets.changeMethodsCoverage,
      },
      {
        key: "executed",
        pass: executedRatioPass(readings, targets.minExecutedPercent),
      },
      {
        key: "passed",
        pass: passedRatioPass(readings, targets.minPassedPercent),
      }
    )
  }
  if (!gate.set) {
    return { status: "unset", checks, targets }
  }
  const passCount = checks.filter((check) => check.pass).length
  const status = passCount === checks.length ? "pass" : "fail"
  return { status, checks, targets }
}

export function saveAppQualityGate(appId, gate) {
  overrides.set(appId, gate)
  return gate
}

export function appQualityGateStatus(appId, gate = getAppQualityGate(appId)) {
  if (!gate?.set) {
    return "unset"
  }
  const readings = mockAppReadings(appId)
  const codePass = readings.codeChangeCoverage >= gate.targets.codeChangeCoverage
  const methodPass = readings.changeMethodsCoverage >= gate.targets.changeMethodsCoverage
  if (codePass && methodPass) {
    return "pass"
  }
  return "fail"
}

export function summarizeAppQualityGates(appIds = []) {
  return appIds.reduce(
    (summary, appId) => {
      const status = appQualityGateStatus(appId)
      summary.total += 1
      if (status === "pass") {
        summary.passing += 1
      }
      if (status === "unset") {
        summary.unset += 1
      }
      return summary
    },
    { passing: 0, unset: 0, total: 0 }
  )
}
