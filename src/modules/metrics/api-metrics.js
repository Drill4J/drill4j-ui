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
import axios from "axios"
import { runCatching } from "../util"
import {
  axiosListParamsSerializer,
  serializeListQueryParams,
} from "./query-params"

const enc = encodeURIComponent

function requireId(name, value) {
  if (!value) {
    throw new Error(`${name} is required`)
  }
  return enc(value)
}

const groupPath = (groupId) => `/groups/${requireId("groupId", groupId)}`

const appPath = (groupId, appId) =>
  `${groupPath(groupId)}/apps/${requireId("appId", appId)}`

export const buildPath = (groupId, appId, buildId) =>
  `${appPath(groupId, appId)}/builds/${requireId("buildId", buildId)}`

const testSessionPath = (groupId, testSessionId) =>
  `${groupPath(groupId)}/test-sessions/${requireId("testSessionId", testSessionId)}`

/** Coalesce concurrent identical requests (e.g. React StrictMode double-mount in dev). */
const pendingRequests = new Map()

export function dedupedRequest(key, request) {
  const pending = pendingRequests.get(key)
  if (pending) {
    return pending
  }
  const promise = request().finally(() => {
    // Keep the settled promise briefly so StrictMode remounts reuse it
    // instead of firing a second request and a second error toast.
    setTimeout(() => {
      if (pendingRequests.get(key) === promise) {
        pendingRequests.delete(key)
      }
    }, 100)
  })
  pendingRequests.set(key, promise)
  return promise
}

/**
 * @returns {Promise<string[]>}
 */
export async function getGroups() {
  return dedupedRequest("groups", async () => {
    const response = await runCatching(axios.get("/groups"))
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @returns {Promise<{ groupId: string, appId: string }[]>}
 */
export async function getApplications(groupId) {
  return dedupedRequest(`applications:${groupId}`, async () => {
    const response = await runCatching(axios.get(`${groupPath(groupId)}/apps`))
    return response.data.data
  })
}

/**
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   branches?: string[],
 *   envIds?: string[],
 *   commitSha?: string,
 *   buildVersion?: string,
 *   sortBy?: string,
 *   sortOrder?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 * @returns {Promise<{ data: object[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getBuilds(params) {
  const {
    groupId,
    appId,
    branches = [],
    envIds = [],
    commitSha,
    buildVersion,
    sortBy,
    sortOrder,
    page = 1,
    pageSize = 20,
  } = params
  const key = [
    "builds",
    groupId,
    appId,
    branches.join(","),
    envIds.join(","),
    commitSha || "",
    buildVersion || "",
    sortBy || "",
    sortOrder || "",
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${appPath(groupId, appId)}/builds`, {
        params: serializeListQueryParams({
          branches,
          envIds,
          commitSha,
          buildVersion,
          sortBy,
          sortOrder,
          page,
          pageSize,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {{ query?: string, page?: number, pageSize?: number }} [params]
 * @returns {Promise<{ data: string[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getAppBranches(groupId, appId, params = {}) {
  const { query, page = 1, pageSize = 50 } = params
  return dedupedRequest(`branches:${groupId}:${appId}:${query || ""}:${page}:${pageSize}`, async () => {
    const response = await runCatching(
      axios.get(`${appPath(groupId, appId)}/branches`, { params: { query, page, pageSize } })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {{ query?: string, page?: number, pageSize?: number }} [params]
 * @returns {Promise<{ data: string[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getAppEnvIds(groupId, appId, params = {}) {
  const { query, page = 1, pageSize = 50 } = params
  return dedupedRequest(`env-ids:${groupId}:${appId}:${query || ""}:${page}:${pageSize}`, async () => {
    const response = await runCatching(
      axios.get(`${appPath(groupId, appId)}/env-ids`, { params: { query, page, pageSize } })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {{ query?: string, page?: number, pageSize?: number }} [params]
 * @returns {Promise<{ data: string[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getAppTestTags(groupId, appId, params = {}) {
  const { query, page = 1, pageSize = 50 } = params
  return dedupedRequest(`test-tags:${groupId}:${appId}:${query || ""}:${page}:${pageSize}`, async () => {
    const response = await runCatching(
      // NOTE: served by the backend but missing from openapi.yml
      axios.get(`${appPath(groupId, appId)}/test-tags`, { params: { query, page, pageSize } })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   branches?: string[],
 *   envIds?: string[],
 *   testTags?: string[],
 *   testProjectIds?: string[],
 *   size?: number,
 * }} params
 * @returns {Promise<object[]>}
 */
export async function getAppCoverageTrends(params) {
  const {
    groupId,
    appId,
    branches = [],
    envIds = [],
    testTags = [],
    testProjectIds = [],
    size = 100,
  } = params
  const key = [
    "app-coverage-trends",
    groupId,
    appId,
    branches.join(","),
    envIds.join(","),
    testTags.join(","),
    testProjectIds.join(","),
    size,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${appPath(groupId, appId)}/coverage-trends`, {
        params: serializeListQueryParams({
          branches,
          envIds,
          testTags,
          testProjectIds,
          size,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return response.data.data
  })
}

/**
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   branches?: string[],
 *   envIds?: string[],
 *   testTags?: string[],
 *   testProjectIds?: string[],
 *   baselineBuildId: string,
 *   size?: number,
 * }} params
 * @returns {Promise<object[]>}
 */
export async function getAppChangesTrends(params) {
  const {
    groupId,
    appId,
    branches = [],
    envIds = [],
    testTags = [],
    testProjectIds = [],
    baselineBuildId,
    size = 100,
  } = params
  const key = [
    "app-changes-trends",
    groupId,
    appId,
    branches.join(","),
    envIds.join(","),
    testTags.join(","),
    testProjectIds.join(","),
    baselineBuildId || "",
    size,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${appPath(groupId, appId)}/changes-trends`, {
        params: serializeListQueryParams({
          branches,
          envIds,
          testTags,
          testProjectIds,
          baselineBuildId,
          size,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 */
export async function getBuildDetail(groupId, appId, buildId) {
  const path = buildPath(groupId, appId, buildId)
  return dedupedRequest(`build:${groupId}:${appId}:${buildId}`, async () => {
    const response = await runCatching(axios.get(path))
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 * @param {{ baselineBuildId?: string, envIds?: string[], branches?: string[], testResults?: string[], testProjectIds?: string[] }} [filters]
 */
export async function getBuildCoverageByProbes(groupId, appId, buildId, filters = {}) {
  const path = buildPath(groupId, appId, buildId)
  const { baselineBuildId, envIds, branches, testResults, testProjectIds } = filters
  const key = `coverage-probes:${groupId}:${appId}:${buildId}:${baselineBuildId}:${envIds?.join(",")}:${branches?.join(",")}:${testResults?.join(",")}:${testProjectIds?.join(",")}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/coverage-by-probes`, {
        params: serializeListQueryParams({
          baselineBuildId,
          envIds,
          branches,
          testResults,
          testProjectIds,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 * @param {{ baselineBuildId?: string, envIds?: string[], branches?: string[], testResults?: string[], testProjectIds?: string[] }} [filters]
 */
export async function getBuildCoverageByMethods(groupId, appId, buildId, filters = {}) {
  const path = buildPath(groupId, appId, buildId)
  const { baselineBuildId, envIds, branches, testResults, testProjectIds } = filters
  const key = `coverage-by-methods:${groupId}:${appId}:${buildId}:${baselineBuildId}:${envIds?.join(",")}:${branches?.join(",")}:${testResults?.join(",")}:${testProjectIds?.join(",")}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/coverage-by-methods`, {
        params: serializeListQueryParams({
          baselineBuildId,
          envIds,
          branches,
          testResults,
          testProjectIds,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 * @param {string} baselineBuildId
 */
export async function getBuildChangesSummary(groupId, appId, buildId, baselineBuildId) {
  const path = buildPath(groupId, appId, buildId)
  const key = `changes-summary:${groupId}:${appId}:${buildId}:${baselineBuildId}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/changes/summary`, {
        params: { baselineBuildId },
      })
    )
    return response.data.data
  })
}

/**
 * Impacted-test totals for a build compared with a baseline.
 * `metrics` includes impacted_tests, passed_impacted_tests, and failed_impacted_tests.
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   buildVersion?: string,
 *   baselineBuildVersion?: string,
 * }} params
 */
export async function getBuildDiffReport(params) {
  const { groupId, appId, buildVersion, baselineBuildVersion } = params
  const key = `build-diff-report:${groupId}:${appId}:${buildVersion}:${baselineBuildVersion}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      // NOTE: legacy route; no scoped replacement exists and it is missing from openapi.yml
      axios.get("/metrics/build-diff-report", {
        params: { groupId, appId, buildVersion, baselineBuildVersion },
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 */
export async function getSimilarBuilds(groupId, appId, buildId) {
  const path = buildPath(groupId, appId, buildId)
  return dedupedRequest(`similar-builds:${groupId}:${appId}:${buildId}`, async () => {
    const response = await runCatching(axios.get(`${path}/similar-builds`))
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 */
export async function getBuildTestSessionStats(groupId, appId, buildId) {
  const path = buildPath(groupId, appId, buildId)
  return dedupedRequest(`test-session-stats:${groupId}:${appId}:${buildId}`, async () => {
    const response = await runCatching(axios.get(`${path}/test-sessions/summary`))
    return response.data.data
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testTaskIds?: string[],
 *   testProjectIds?: string[],
 *   createdBys?: string[],
 *   results?: string[],
 *   sortBy?: string,
 *   sortOrder?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 * @returns {Promise<{ data: object[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getGroupTestSessions(params) {
  const {
    groupId,
    testTaskIds = [],
    testProjectIds = [],
    createdBys = [],
    results = [],
    sortBy,
    sortOrder,
    page = 1,
    pageSize = 20,
  } = params
  const key = [
    "group-test-sessions",
    groupId,
    testTaskIds.join(","),
    testProjectIds.join(","),
    createdBys.join(","),
    results.join(","),
    sortBy,
    sortOrder,
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${groupPath(groupId)}/test-sessions`, {
        params: serializeListQueryParams({
          testTaskIds,
          testProjectIds,
          createdBys,
          results,
          page,
          pageSize,
          ...(sortBy ? { sortBy, sortOrder } : {}),
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   buildId: string,
 *   testTaskIds?: string[],
 *   testProjectIds?: string[],
 *   createdBys?: string[],
 *   results?: string[],
 *   sortBy?: string,
 *   sortOrder?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 * @returns {Promise<{ data: object[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getBuildTestSessions(params) {
  const {
    groupId,
    appId,
    buildId,
    testTaskIds = [],
    testProjectIds = [],
    createdBys = [],
    results = [],
    sortBy,
    sortOrder,
    page = 1,
    pageSize = 20,
  } = params
  const path = buildPath(groupId, appId, buildId)
  const key = [
    "build-test-sessions",
    groupId,
    appId,
    buildId,
    testTaskIds.join(","),
    testProjectIds.join(","),
    createdBys.join(","),
    results.join(","),
    sortBy,
    sortOrder,
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/test-sessions`, {
        params: serializeListQueryParams({
          testTaskIds,
          testProjectIds,
          createdBys,
          results,
          page,
          pageSize,
          ...(sortBy ? { sortBy, sortOrder } : {}),
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {{
 *   groupId: string,
 *   buildId?: string,
 *   field: string,
 *   query?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 * @returns {Promise<{ data: string[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getTestSessionFilterOptions(params) {
  const { groupId, buildId, field, query, page = 1, pageSize = 50 } = params
  const key = [
    "test-session-filter-options",
    groupId,
    buildId || "",
    field,
    query || "",
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${groupPath(groupId)}/test-sessions/filter-options`, {
        params: {
          field,
          query,
          page,
          pageSize,
          ...(buildId ? { buildId } : {}),
        },
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {string} groupId
 * @param {string} testSessionId
 * @param {string} [buildId]
 */
export async function getTestSessionDetail(groupId, testSessionId, buildId) {
  const key = `test-session:${groupId}:${testSessionId}:${buildId ?? ""}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(testSessionPath(groupId, testSessionId), {
        params: { buildId },
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} testSessionId
 * @param {{ page?: number, pageSize?: number }} [params]
 * @returns {Promise<{ data: object[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getTestSessionBuilds(groupId, testSessionId, params = {}) {
  const { page = 1, pageSize = 20 } = params
  const key = `test-session-builds:${groupId}:${testSessionId}:${page}:${pageSize}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${testSessionPath(groupId, testSessionId)}/builds`, {
        params: { page, pageSize },
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {string} groupId
 * @param {string} testSessionId
 * @param {string} buildId
 */
export async function getTestSessionCoverageSummary(
  groupId,
  testSessionId,
  buildId,
  testDefinitionId
) {
  const key = `test-session-coverage:${groupId}:${testSessionId}:${buildId}:${testDefinitionId ?? ""}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${testSessionPath(groupId, testSessionId)}/coverage`, {
        params: { buildId, testDefinitionId },
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} testSessionId
 * @param {string} [buildId]
 * @param {{
 *   query?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} [params]
 * @returns {Promise<{ data: object[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getTestSessionDefinitions(groupId, testSessionId, buildId, params = {}) {
  const { query, page = 1, pageSize = 20 } = params
  const key = [
    "test-session-definitions",
    groupId,
    testSessionId,
    buildId ?? "",
    query ?? "",
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${testSessionPath(groupId, testSessionId)}/definitions`, {
        params: { buildId, query, page, pageSize },
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testSessionId: string,
 *   buildId?: string,
 *   path?: string,
 *   testNames?: string[],
 *   testResults?: string[],
 *   testTags?: string[],
 *   sortBy?: string,
 *   sortOrder?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 */
export async function getTestLaunches(params) {
  const {
    groupId,
    testSessionId,
    buildId,
    path,
    testNames = [],
    testResults = [],
    testTags = [],
    sortBy,
    sortOrder,
    page = 1,
    pageSize = 20,
  } = params
  const key = [
    "test-launches",
    groupId,
    testSessionId,
    buildId,
    path,
    testNames.join(","),
    testResults.join(","),
    testTags.join(","),
    sortBy,
    sortOrder,
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${testSessionPath(groupId, testSessionId)}/launches`, {
        params: serializeListQueryParams({
          buildId,
          path,
          testNames,
          testResults,
          testTags,
          sortBy,
          sortOrder,
          page,
          pageSize,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testSessionId: string,
 *   buildId?: string,
 *   testPaths?: string[],
 *   results?: string[],
 *   sortBy?: string,
 *   sortOrder?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 */
export async function getTestFileLaunches(params) {
  const {
    groupId,
    testSessionId,
    buildId,
    testPaths = [],
    results = [],
    sortBy,
    sortOrder,
    page = 1,
    pageSize = 20,
  } = params
  const key = [
    "test-file-launches",
    groupId,
    testSessionId,
    buildId,
    testPaths.join(","),
    results.join(","),
    sortBy,
    sortOrder,
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(
        `${testSessionPath(groupId, testSessionId)}/test-files`,
        {
          params: serializeListQueryParams({
            buildId,
            testPaths,
            results,
            sortBy,
            sortOrder,
            page,
            pageSize,
          }),
          paramsSerializer: axiosListParamsSerializer,
        }
      )
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testSessionId: string,
 *   buildId?: string,
 * }} params
 */
export async function getTestFileLaunchFilterOptions(params) {
  const { groupId, testSessionId, buildId } = params
  const key = ["test-file-launch-filter-options", groupId, testSessionId, buildId].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(
        `${testSessionPath(groupId, testSessionId)}/test-files/filter-options`,
        {
          params: serializeListQueryParams({ buildId }),
          paramsSerializer: axiosListParamsSerializer,
        }
      )
    )
    return response.data.data
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testSessionId: string,
 *   buildId?: string,
 *   query?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 * @returns {Promise<{ data: string[], paging: { page: number, pageSize: number, total: number } }>}
 */
export async function getTestFileLaunchPathOptions(params) {
  const { groupId, testSessionId, buildId, query, page = 1, pageSize = 50 } = params
  const key = [
    "test-file-launch-path-options",
    groupId,
    testSessionId,
    buildId,
    query || "",
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(
        `${testSessionPath(groupId, testSessionId)}/test-files/filter-options`,
        {
          params: serializeListQueryParams({
            buildId,
            query,
            page,
            pageSize,
          }),
          paramsSerializer: axiosListParamsSerializer,
        }
      )
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testSessionId: string,
 *   buildId?: string,
 *   path: string,
 *   testPaths?: string[],
 *   results?: string[],
 *   sortBy?: string,
 *   sortOrder?: string,
 *   pageSize?: number,
 * }} params
 * @returns {Promise<{ page: number }>}
 */
export async function getTestFileLaunchPage(params) {
  const {
    groupId,
    testSessionId,
    buildId,
    path,
    testPaths = [],
    results = [],
    sortBy,
    sortOrder,
    pageSize,
  } = params
  const key = [
    "test-file-launch-page",
    groupId,
    testSessionId,
    buildId,
    path,
    testPaths.join(","),
    results.join(","),
    sortBy,
    sortOrder,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(
        `${testSessionPath(groupId, testSessionId)}/test-files/page`,
        {
          params: serializeListQueryParams({
            buildId,
            path,
            testPaths,
            results,
            sortBy,
            sortOrder,
            pageSize,
          }),
          paramsSerializer: axiosListParamsSerializer,
        }
      )
    )
    return response.data.data
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testSessionId: string,
 *   buildId?: string,
 *   path?: string,
 * }} params
 */
export async function getTestLaunchFilterOptions(params) {
  const { groupId, testSessionId, buildId, path } = params
  const key = ["test-launch-filter-options", groupId, testSessionId, buildId, path].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(
        `${testSessionPath(groupId, testSessionId)}/launches/filter-options`,
        {
          params: serializeListQueryParams({ buildId, path }),
          paramsSerializer: axiosListParamsSerializer,
        }
      )
    )
    return response.data.data
  })
}

/**
 * @param {{
 *   groupId: string,
 *   testSessionId: string,
 *   buildId?: string,
 *   path?: string,
 *   launchId: string,
 *   testNames?: string[],
 *   testResults?: string[],
 *   testTags?: string[],
 *   sortBy?: string,
 *   sortOrder?: string,
 *   pageSize?: number,
 * }} params
 * @returns {Promise<{ page: number }>}
 */
export async function getTestLaunchPage(params) {
  const {
    groupId,
    testSessionId,
    buildId,
    path,
    launchId,
    testNames = [],
    testResults = [],
    testTags = [],
    sortBy,
    sortOrder,
    pageSize,
  } = params
  const key = [
    "test-launch-page",
    groupId,
    testSessionId,
    buildId,
    path,
    launchId,
    testNames.join(","),
    testResults.join(","),
    testTags.join(","),
    sortBy,
    sortOrder,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(
        `${testSessionPath(groupId, testSessionId)}/launches/page`,
        {
          params: serializeListQueryParams({
            buildId,
            path,
            launchId,
            testNames,
            testResults,
            testTags,
            sortBy,
            sortOrder,
            pageSize,
          }),
          paramsSerializer: axiosListParamsSerializer,
        }
      )
    )
    return response.data.data
  })
}

function impactedTestsScopeKey(body) {
  return [
    body.groupId,
    body.appId,
    body.buildId,
    body.baselineBuildId,
    body.methodSignature || "",
    body.testPath || "",
    body.testName || "",
    body.testRunner || "",
    body.testTag || "",
    body.testTaskId || "",
    body.testProjectId || "",
    body.testOutcome || "",
    (body.coverageBranches || []).join(","),
    (body.coverageAppEnvIds || []).join(","),
    body.sortBy || "",
    body.sortOrder || "",
  ].join(":")
}

/**
 * Splits the scope identifiers out of an impacted-tests body: they go to the path
 * and query, the remaining filters go to the request body.
 */
function impactedTestsRequest(body) {
  const { groupId, appId, buildId, baselineBuildId, ...filters } = body
  const path = `${buildPath(groupId, appId, buildId)}/impacted-tests`
  if (!baselineBuildId) {
    throw new Error("baselineBuildId is required")
  }
  return { path, filters, config: { params: { baselineBuildId } } }
}

/**
 * @param {{ groupId: string, appId: string, buildId: string, baselineBuildId: string } & object} body
 * TODO: pass `impactStatuses` from the UI; omit for now so the API default (IMPACTED) applies.
 */
export async function postImpactedTests(body) {
  const { path, filters, config } = impactedTestsRequest(body)
  const key = `impacted-tests:${impactedTestsScopeKey(body)}:${body.page ?? 1}:${body.pageSize ?? 20}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(axios.post(path, filters, config))
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {object} body Same scope and filter fields as postImpactedTests
 * @returns {Promise<{ testPaths: string[], testNames: string[], testRunners: string[], testTags: string[], testTaskIds: string[], testProjectIds: string[] }>}
 */
export async function postImpactedTestsFilterOptions(body) {
  const { path, filters, config } = impactedTestsRequest(body)
  const key = `impacted-tests-filter-options:${impactedTestsScopeKey(body)}`
  return dedupedRequest(key, async () => {
    // NOTE: served by the backend but missing from openapi.yml
    const response = await runCatching(axios.post(`${path}/filter-options`, filters, config))
    return response.data.data
  })
}

/**
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   buildId: string,
 *   baselineBuildId: string,
 *   testResults?: string[],
 *   testProjectIds?: string[],
 *   envIds?: string[],
 *   branches?: string[],
 *   changeTypes?: string[],
 *   hasImpactedTests?: boolean,
 *   methodSignature?: string,
 *   testDefinitionId?: string,
 *   sortBy?: string,
 *   sortOrder?: string,
 *   page?: number,
 *   pageSize?: number,
 * }} params
 */
export async function getBuildChanges(params) {
  const {
    groupId,
    appId,
    buildId,
    page = 1,
    pageSize = 20,
    testTags: _testTags,
    ...rest
  } = params
  const path = buildPath(groupId, appId, buildId)
  const key = [
    "build-changes",
    groupId,
    appId,
    buildId,
    rest.baselineBuildId,
    rest.testResults?.join(","),
    rest.testProjectIds?.join(","),
    rest.envIds?.join(","),
    rest.branches?.join(","),
    rest.changeTypes?.join(","),
    rest.hasImpactedTests,
    rest.methodSignature,
    rest.testDefinitionId,
    rest.sortBy,
    rest.sortOrder,
    page,
    pageSize,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/changes`, {
        params: serializeListQueryParams({ ...rest, page, pageSize }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

function coverageFilterKey(groupId, appId, buildId, filters = {}) {
  const {
    envIds,
    branches,
    testResults,
    testProjectIds,
    packageName,
    className,
    testSessionId,
    testDefinitionId,
  } = filters
  return `${groupId}:${appId}:${buildId}:${envIds?.join(",")}:${branches?.join(",")}:${testResults?.join(",")}:${testProjectIds?.join(",")}:${packageName}:${className}:${testSessionId}:${testDefinitionId}`
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 * @param {string} baselineBuildId
 * @param {{
 *   envIds?: string[],
 *   branches?: string[],
 *   testResults?: string[],
 *   testProjectIds?: string[],
 *   includeOtherBuilds?: boolean,
 * }} [filters]
 */
export async function getChangesCoverageTreemap(groupId, appId, buildId, baselineBuildId, filters = {}) {
  const path = buildPath(groupId, appId, buildId)
  const {
    envIds,
    branches,
    testResults,
    testProjectIds,
    includeOtherBuilds,
  } = filters
  const key = [
    "changes-coverage-treemap",
    groupId,
    appId,
    buildId,
    baselineBuildId,
    envIds?.join(","),
    branches?.join(","),
    testResults?.join(","),
    testProjectIds?.join(","),
    includeOtherBuilds,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/changes/chart`, {
        params: serializeListQueryParams({
          baselineBuildId,
          envIds,
          branches,
          testResults,
          testProjectIds,
          includeOtherBuilds,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return response.data.data
  })
}

export async function getCoverageTreemap(groupId, appId, buildId, filters = {}) {
  const path = buildPath(groupId, appId, buildId)
  const {
    envIds,
    branches,
    testResults,
    testProjectIds,
    packageNamePattern,
    classNamePattern,
    rootId,
    testSessionId,
    testDefinitionId,
    includeOtherBuilds,
  } = filters
  const key = [
    "coverage-treemap",
    groupId,
    appId,
    buildId,
    envIds?.join(","),
    branches?.join(","),
    testResults?.join(","),
    testProjectIds?.join(","),
    packageNamePattern,
    classNamePattern,
    rootId,
    testSessionId,
    testDefinitionId,
    includeOtherBuilds,
  ].join(":")
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/coverage-chart`, {
        params: serializeListQueryParams({
          envIds,
          branches,
          testResults,
          testProjectIds,
          packageNamePattern,
          classNamePattern,
          rootId,
          testSessionId,
          testDefinitionId,
          includeOtherBuilds,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 * @param {{ envIds?: string[], branches?: string[], testResults?: string[], testProjectIds?: string[] }} [filters]
 */
export async function getCoverageByPackage(groupId, appId, buildId, filters = {}) {
  const path = buildPath(groupId, appId, buildId)
  const { testTags: _testTags, ...safeFilters } = filters
  const key = `coverage-packages:${coverageFilterKey(groupId, appId, buildId, safeFilters)}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/packages`, {
        params: serializeListQueryParams(safeFilters),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return response.data.data
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 * @param {{
 *   packageName?: string,
 *   envIds?: string[],
 *   branches?: string[],
 *   testResults?: string[],
 *   testProjectIds?: string[],
 *   page?: number,
 *   pageSize?: number,
 *   sortBy?: string,
 *   sortOrder?: string,
 * }} [params]
 */
export async function getCoverageByClass(groupId, appId, buildId, params = {}) {
  const path = buildPath(groupId, appId, buildId)
  const { page = 1, pageSize = 20, sortBy, sortOrder, testTags: _testTags, ...filters } = params
  const key = `coverage-classes:${coverageFilterKey(groupId, appId, buildId, filters)}:${page}:${pageSize}:${sortBy ?? ""}:${sortOrder ?? ""}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/classes`, {
        params: serializeListQueryParams({
          ...filters,
          page,
          pageSize,
          ...(sortBy ? { sortBy, sortOrder: sortOrder ?? "ASC" } : {}),
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {string} groupId
 * @param {string} appId
 * @param {string} buildId
 * @param {{
 *   packageName?: string,
 *   className?: string,
 *   envIds?: string[],
 *   branches?: string[],
 *   testResults?: string[],
 *   testProjectIds?: string[],
 *   page?: number,
 *   pageSize?: number,
 *   sortBy?: string,
 *   sortOrder?: string,
 * }} [params]
 */
export async function getCoverageMethods(groupId, appId, buildId, params = {}) {
  const path = buildPath(groupId, appId, buildId)
  const { page = 1, pageSize = 10, testTags: _testTags, ...filters } = params
  const key = `coverage-methods:${coverageFilterKey(groupId, appId, buildId, filters)}:${page}:${pageSize}:${filters.sortBy ?? ""}:${filters.sortOrder ?? ""}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get(`${path}/methods`, {
        params: serializeListQueryParams({
          ...filters,
          page,
          pageSize,
        }),
        paramsSerializer: axiosListParamsSerializer,
      })
    )
    return {
      data: response.data.data,
      paging: response.data.paging,
    }
  })
}

/**
 * @param {string} groupId
 * @returns {Promise<number | null>} Epoch milliseconds of the last successfully
 *   processed ETL record, or null when unknown / unauthorized.
 */
export async function getLastProcessedTimestamp(groupId) {
  return dedupedRequest(`last-processed-timestamp:${groupId}`, async () => {
    try {
      const response = await axios.get(
        "/metrics/jobs/last-processed-timestamp",
        { params: { groupId } }
      )
      const value = response.data?.data?.lastProcessedTimestamp
      return typeof value === "number" ? value : null
    } catch (error) {
      if (error?.response?.status === 401 || error?.response?.status === 403) {
        return null
      }
      const message =
        error?.response?.data?.message || error?.message || "Unknown error"
      throw new Error(message)
    }
  })
}

/**
 * @param {string} groupId
 * @param {{ fromDay?: string, toDay?: string }} [params]
 * @returns {Promise<Record<string, string>>} Map of ISO date → EtlDailyStatus
 */
export async function getDailyRefreshStatuses(groupId, params = {}) {
  const { fromDay, toDay } = params
  const key = `jobs-status:${groupId}:${fromDay ?? ""}:${toDay ?? ""}`
  return dedupedRequest(key, async () => {
    const response = await runCatching(
      axios.get("/metrics/jobs/status", {
        params: {
          groupId,
          ...(fromDay ? { fromDay } : {}),
          ...(toDay ? { toDay } : {}),
        },
      })
    )
    return response.data?.data ?? {}
  })
}

/**
 * Incremental ETL sync for the current day (force-run today's watermark catch-up).
 * HTTP 202 means a matching job is already running and no report data is ready yet.
 * @param {string} groupId
 * @param {{ testSessionId?: string }} [params]
 * @returns {Promise<{ message: string, accepted: boolean }>}
 */
export async function syncMetrics(groupId, params = {}) {
  const { testSessionId } = params
  return dedupedRequest(`sync:${groupId}:${testSessionId || ""}`, async () => {
    const response = await runCatching(
      axios.post("/metrics/sync", null, {
        params: {
          groupId,
          ...(testSessionId ? { testSessionId } : {}),
        },
      })
    )
    const accepted = response.status === 202
    const data = response.data?.data
    const message =
      typeof data === "string"
        ? data
        : response.data?.message ??
          (accepted
            ? "Job is running. Check the status later."
            : "Metrics synchronized successfully")
    return { message, accepted }
  })
}

/**
 * Full or day-scoped ETL reload (replaces the former POST /metrics/refresh).
 * @param {string} groupId
 * @param {{
 *   reset?: boolean,
 *   fromDay?: string,
 *   toDay?: string,
 *   workers?: number,
 *   testSessionId?: string,
 * }} [params]
 * @returns {Promise<string>} Success message from the API
 */
export async function reloadMetrics(groupId, params = {}) {
  const { reset, fromDay, toDay, workers, testSessionId } = params
  const response = await runCatching(
    axios.post("/metrics/reload", null, {
      params: {
        groupId,
        ...(testSessionId ? { testSessionId } : {}),
        ...(reset != null ? { reset } : {}),
        ...(fromDay ? { fromDay } : {}),
        ...(toDay ? { toDay } : {}),
        ...(workers != null ? { workers } : {}),
      },
    })
  )
  return (
    response.data?.message ??
    (typeof response.data?.data === "string" ? response.data.data : null) ??
    "Metrics reloaded successfully"
  )
}
