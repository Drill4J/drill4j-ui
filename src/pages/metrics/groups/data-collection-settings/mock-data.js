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

/** Group-level Smart Coverage settings mock. Not wired to the API. */

export const DEFAULT_SMART_COVERAGE = {
  enabled: true,
  branches: [],
  environments: [],
  testStatuses: ["PASSED", "UNQUALIFIED"],
}

export const SMART_COVERAGE_TEST_STATUSES = [
  "PASSED",
  "UNQUALIFIED",
  "FAILED",
  "SKIPPED",
  "SMART_SKIPPED",
]

let groupSmartCoverage = { ...DEFAULT_SMART_COVERAGE, testStatuses: [...DEFAULT_SMART_COVERAGE.testStatuses] }

export function normalizeSmartCoverage(value) {
  return {
    enabled: value?.enabled !== false,
    branches: Array.isArray(value?.branches) ? value.branches.filter(Boolean) : [],
    environments: Array.isArray(value?.environments) ? value.environments.filter(Boolean) : [],
    testStatuses: Array.isArray(value?.testStatuses)
      ? value.testStatuses
      : [...DEFAULT_SMART_COVERAGE.testStatuses],
  }
}

export function getGroupSmartCoverage() {
  return normalizeSmartCoverage(groupSmartCoverage)
}

export function saveGroupSmartCoverage(value) {
  groupSmartCoverage = normalizeSmartCoverage(value)
  return getGroupSmartCoverage()
}
