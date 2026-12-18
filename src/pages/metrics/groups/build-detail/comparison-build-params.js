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

export const COMPARISON_SECTIONS = ["changes", "impacted-tests"]

/** Build payloads expose the internal id as `id` (lists) or `buildId` (detail). */
const buildIdOf = (build) => build?.id ?? build?.buildId

/**
 * Stable key for comparison scope — matches fields sent to comparison APIs.
 * @param {{ groupId?: string, appId?: string, id?: string, buildId?: string }} build
 * @param {{ id?: string, buildId?: string }} baselineBuild
 */
export function getComparisonScopeKey(build, baselineBuild) {
  return [
    build?.groupId ?? "",
    build?.appId ?? "",
    buildIdOf(build) ?? "",
    buildIdOf(baselineBuild) ?? "",
  ].join(":")
}

/**
 * Scope fields consumed by the build-scoped comparison APIs: groupId, appId and
 * buildId go to the path, baselineBuildId to the query.
 * @param {{ groupId: string, appId: string, id?: string, buildId?: string }} build
 * @param {{ id?: string, buildId?: string }} baselineBuild
 */
function comparisonScope(build, baselineBuild) {
  return {
    groupId: build.groupId,
    appId: build.appId,
    buildId: buildIdOf(build),
    baselineBuildId: buildIdOf(baselineBuild),
  }
}

/**
 * @param {{ groupId: string, appId: string, id?: string, buildId?: string }} build
 * @param {{ id?: string, buildId?: string }} baselineBuild
 * @param {Record<string, unknown>} [extra]
 */
export function buildComparisonRequestBody(build, baselineBuild, extra = {}) {
  return {
    ...comparisonScope(build, baselineBuild),
    page: 1,
    pageSize: 20,
    ...extra,
  }
}

/**
 * @param {{ groupId: string, appId: string, id?: string, buildId?: string }} build
 * @param {{ id?: string, buildId?: string }} baselineBuild
 * @param {Record<string, unknown>} [extra]
 */
export function buildComparisonQueryParams(build, baselineBuild, extra = {}) {
  return {
    ...comparisonScope(build, baselineBuild),
    ...extra,
  }
}
