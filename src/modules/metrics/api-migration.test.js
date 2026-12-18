import axios from "axios"
import {
  getApplications,
  getBuildDetail,
  getBuildChanges,
  getBuildCoverageByProbes,
  getBuildTestSessions,
  getCoverageMethods,
  postImpactedTests,
  postImpactedTestsFilterOptions,
  getTestFileLaunchPage,
  getTestSessionCoverageSummary,
} from "./api-metrics"
import { deleteTestSession } from "../data-management/api-data-management"
import { getMethods } from "../method-ignore-rules/api-method-ignore-rules"
import { getGroupSettings } from "../group-settings/api-group-settings"
import { getAppQualityGateTargets, saveAppQualityGateTargets } from "./api-app-quality-gates"
import { getMilestoneChart, getMilestoneItems, getMilestoneReport, listMilestones, listReleaseTracks, saveMilestone, saveMilestoneTargets, saveReleaseTrack } from "./api-release-tracks"

jest.mock("axios", () => ({
  get: jest.fn(),
  post: jest.fn(),
  put: jest.fn(),
  delete: jest.fn(),
}))

beforeEach(() => {
  jest.clearAllMocks()
  axios.get.mockResolvedValue({ data: { data: [], paging: {} } })
  axios.post.mockResolvedValue({ data: { data: [], paging: {} } })
  axios.put.mockResolvedValue({ data: { data: null } })
  axios.delete.mockResolvedValue({ data: { message: "Deleted" } })
})

test("scopes application and build sessions requests and encodes identifiers", async () => {
  await getApplications("group/a")
  expect(axios.get).toHaveBeenCalledWith("/groups/group%2Fa/apps")
  await getBuildTestSessions({ groupId: "group/a", appId: "app/b", buildId: "build/c" })
  expect(axios.get).toHaveBeenLastCalledWith(
    "/groups/group%2Fa/apps/app%2Fb/builds/build%2Fc/test-sessions",
    expect.objectContaining({ params: expect.not.objectContaining({ groupId: expect.anything() }) })
  )
})

test("uses scoped test session coverage and file page routes", async () => {
  await getTestSessionCoverageSummary("group/a", "session/b", "build/c")
  expect(axios.get).toHaveBeenCalledWith(
    "/groups/group%2Fa/test-sessions/session%2Fb/coverage",
    { params: { buildId: "build/c", testDefinitionId: undefined } }
  )
  await getTestFileLaunchPage({ groupId: "group/a", testSessionId: "session/b", path: "test" })
  expect(axios.get).toHaveBeenLastCalledWith(
    "/groups/group%2Fa/test-sessions/session%2Fb/test-files/page",
    expect.objectContaining({ params: expect.objectContaining({ path: "test" }) })
  )
})

test("uses scoped settings and raw method routes", async () => {
  await getGroupSettings("group/a")
  await getMethods("group/a", "app/b", "build/c", "Class")
  expect(axios.get).toHaveBeenNthCalledWith(1, "/groups/group%2Fa/settings")
  expect(axios.get).toHaveBeenNthCalledWith(
    2,
    "/groups/group%2Fa/apps/app%2Fb/builds/build%2Fc/raw-methods/list",
    { params: { className: "Class", page: 1, pageSize: 100 } }
  )
})

test("requires a project for scoped session deletion", async () => {
  await expect(deleteTestSession("group", undefined, "session")).rejects.toThrow()
  expect(axios.delete).not.toHaveBeenCalled()
  await deleteTestSession("group/a", "project/b", "session/c")
  expect(axios.delete).toHaveBeenCalledWith(
    "/groups/group%2Fa/test-projects/project%2Fb/sessions/session%2Fc"
  )
})

test("build coverage and changes use scoped paths without identifiers in query", async () => {
  await getBuildDetail("g", "a", "b")
  expect(axios.get).toHaveBeenLastCalledWith("/groups/g/apps/a/builds/b")
  await getBuildCoverageByProbes("g", "a", "b", { baselineBuildId: "base" })
  expect(axios.get).toHaveBeenLastCalledWith(
    "/groups/g/apps/a/builds/b/coverage-by-probes",
    expect.objectContaining({ params: expect.objectContaining({ baselineBuildId: "base" }) })
  )
  await getCoverageMethods("g", "a", "b", { className: "Example" })
  expect(axios.get).toHaveBeenLastCalledWith(
    "/groups/g/apps/a/builds/b/methods",
    expect.objectContaining({ params: expect.not.objectContaining({ buildId: expect.anything() }) })
  )
  await getBuildChanges({ groupId: "g", appId: "a", buildId: "b", baselineBuildId: "base" })
  expect(axios.get).toHaveBeenLastCalledWith(
    "/groups/g/apps/a/builds/b/changes",
    expect.objectContaining({ params: expect.objectContaining({ baselineBuildId: "base" }) })
  )
  await expect(getBuildDetail("g", undefined, "b")).rejects.toThrow()
})

test("impacted test requests carry baseline in query and filters in body", async () => {
  const body = {
    groupId: "g", appId: "a", buildId: "b", baselineBuildId: "base",
    methodSignature: "method", page: 1,
  }
  await postImpactedTests(body)
  expect(axios.post).toHaveBeenLastCalledWith(
    "/groups/g/apps/a/builds/b/impacted-tests",
    { methodSignature: "method", page: 1 },
    { params: { baselineBuildId: "base" } }
  )
  await postImpactedTestsFilterOptions(body)
  expect(axios.post).toHaveBeenLastCalledWith(
    "/groups/g/apps/a/builds/b/impacted-tests/filter-options",
    { methodSignature: "method", page: 1 },
    { params: { baselineBuildId: "base" } }
  )
  await expect(postImpactedTestsFilterOptions({ ...body, baselineBuildId: undefined })).rejects.toThrow()
})

test("deduplicates builds only within the same group and application", async () => {
  await Promise.all([
    getBuildDetail("scope-a", "app", "build"),
    getBuildDetail("scope-b", "app", "build"),
    getBuildDetail("scope-a", "other", "build"),
    getBuildDetail("scope-a", "app", "build"),
  ])
  expect(axios.get).toHaveBeenCalledTimes(3)
})

test("release track and milestone lists use scoped encoded paths", async () => {
  await listReleaseTracks("group/a")
  await listMilestones("group/a", "track/b")
  expect(axios.get).toHaveBeenNthCalledWith(1, "/groups/group%2Fa/release-tracks/list")
  expect(axios.get).toHaveBeenNthCalledWith(2, "/groups/group%2Fa/release-tracks/track%2Fb/milestones/list")
  await expect(listMilestones("group", "")).rejects.toThrow()
})

test("saves a track through PUT with explicit application assignments", async () => {
  await saveReleaseTrack("group/a", "track/b", ["app"])
  expect(axios.put).toHaveBeenCalledWith(
    "/groups/group%2Fa/release-tracks", { trackId: "track/b", apps: ["app"] }
  )
})

test("saves a milestone with encoded scope and validated assignments", async () => {
  const apps = [{ appId: "app", buildId: "build" }]
  await saveMilestone("group/a", "track/b", "version", apps, ["project"])
  expect(axios.put).toHaveBeenCalledWith(
    "/groups/group%2Fa/release-tracks/track%2Fb/milestones",
    { milestoneId: "version", apps, testProjects: ["project"] }
  )
  await expect(saveMilestone("g", "t", "version", [])).rejects.toThrow()
  await expect(saveMilestone("g", "t", "version", [{ appId: "app" }])).rejects.toThrow()
  expect(axios.put).toHaveBeenCalledTimes(1)
})

test("milestone reports, lists and charts use the implemented routes", async () => {
  const base = "/groups/group%2Fa/release-tracks/track%2Fb/milestones/milestone%2Fc"
  await getMilestoneReport("group/a", "track/b", "milestone/c", "baseline")
  expect(axios.get).toHaveBeenNthCalledWith(1, `${base}/overall-report`)
  expect(axios.get).toHaveBeenNthCalledWith(2, `${base}/impact-report`, { params: { baselineMilestoneId: "baseline" } })
  await getMilestoneReport("group/a", "track/b", "milestone/c")
  expect(axios.get).toHaveBeenLastCalledWith(`${base}/impact-report`, { params: {} })
  await getMilestoneItems("group/a", "track/b", "milestone/c", "test-projects", { page: 2 })
  expect(axios.get).toHaveBeenLastCalledWith(`${base}/test-projects`, { params: { page: 2 } })
  await getMilestoneChart("group/a", "track/b", "milestone/c", "apps/impact-chart", "baseline")
  expect(axios.get).toHaveBeenLastCalledWith(`${base}/apps/impact-chart`, { params: { baselineMilestoneId: "baseline" } })
  await expect(getMilestoneChart("group", "track", "milestone", "unexpected")).rejects.toThrow()
})

test("saves milestone targets with the correct scoped route and payload", async () => {
  const targets = {
    changeCodeCoverageTargetPercentage: 80,
    changeMethodsCoverageTargetPercentage: null,
    impactedPassedTestsTargetPercentage: 95,
  }
  await saveMilestoneTargets("group/a", "track/b", "milestone/c", "impact", targets)
  expect(axios.put).toHaveBeenCalledWith(
    "/groups/group%2Fa/release-tracks/track%2Fb/milestones/milestone%2Fc/quality-gates/impact",
    targets
  )
  await expect(saveMilestoneTargets("g", "t", "m", "other", targets)).rejects.toThrow()
})

test("reads and saves scoped application quality gate targets", async () => {
  const targets = {
    codeCoverageTargetPercentage: 80,
    methodsCoverageTargetPercentage: null,
    passedTestsTargetPercentage: 90,
  }
  await getAppQualityGateTargets("group/a", "app/b", "impact")
  expect(axios.get).toHaveBeenLastCalledWith("/groups/group%2Fa/apps/app%2Fb/quality-gates/impact")
  await saveAppQualityGateTargets("group/a", "app/b", "overall", targets)
  expect(axios.put).toHaveBeenCalledWith("/groups/group%2Fa/apps/app%2Fb/quality-gates/overall", targets)
  const impactTargets = {
    changeCodeCoverageTargetPercentage: 70,
    changeMethodsCoverageTargetPercentage: null,
    impactedPassedTestsTargetPercentage: 95,
  }
  await saveAppQualityGateTargets("g", "a", "impact", impactTargets)
  expect(axios.put).toHaveBeenLastCalledWith("/groups/g/apps/a/quality-gates/impact", impactTargets)
  axios.get.mockResolvedValueOnce({ data: {} })
  await expect(getAppQualityGateTargets("g", "a", "overall")).resolves.toBeNull()
  await expect(getAppQualityGateTargets("", "a", "overall")).rejects.toThrow()
  await expect(getAppQualityGateTargets("g", "a", "invalid")).rejects.toThrow()
})
