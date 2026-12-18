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
import { useCallback, useEffect, useMemo, useState } from "react"
import { message, Tabs } from "antd"
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom"
import { BaselineBuildPickerDialog } from "../../../../components/metrics/baseline-build-select"
import { BuildCoverageFiltersBar } from "../../../../components/metrics/build-coverage-filters-bar"
import { TestSessionsFiltersBar } from "../../../../components/metrics/test-sessions-filters-bar"
import * as API from "../../../../modules/metrics/api-metrics"
import { useBuildDetailSearchParams } from "./use-build-detail-search-params"
import { useTestSessionsSearchParams } from "./use-test-sessions-search-params"
import { clearTestSessionsQueryParams } from "../../../../modules/metrics/query-params"
import { BuildCoverageTipBanner } from "./build-coverage-tip-banner"
import {
  BuildChangesTipBanner,
  BuildImpactedTestsTipBanner,
} from "./build-comparison-tip-banner"
import { BuildTestsTipBanner } from "./build-tests-tip-banner"
import { AppQualityGateHeader } from "./app-quality-gate-header"
import { useBuildQualityReport } from "./build-report-header"
import "./build-detail-layout.css"

const TABS_WITH_SESSION_FILTERS = new Set(["tests"])
const TABS_WITH_COVERAGE_FILTERS = new Set(["code", "changes", "impacted-tests"])
const IMPACT_TABS = new Set(["changes", "impacted-tests"])

const REPORT_TABS = [
  { key: "quality-gates", label: "Build Quality Report", path: "" },
  { key: "code", label: "Code Coverage", path: "coverage" },
  { key: "tests", label: "Tests", path: "tests" },
  { key: "changes", label: "Impacted Methods", path: "changes" },
  { key: "impacted-tests", label: "Impacted Tests", path: "impacted-tests" },
]

const COVERAGE_SCOPE_KEYS = [
  "packageName",
  "className",
  "methodId",
  "sortBy",
  "sortOrder",
  "methodsSortBy",
  "methodsSortOrder",
]

const IMPACT_SCOPE_KEYS = [
  "section",
  "methodSignature",
  "methodId",
  "testDefinitionId",
  "hasImpactedTests",
  "sortBy",
  "sortOrder",
  "changeTypes",
  "page",
  "pageSize",
]

function applyTabQueryCleanup(params, fromKey, toKey) {
  if (fromKey === "code" && toKey !== "code") {
    COVERAGE_SCOPE_KEYS.forEach((key) => params.delete(key))
  }
  if (IMPACT_TABS.has(fromKey) && !IMPACT_TABS.has(toKey)) {
    IMPACT_SCOPE_KEYS.forEach((key) => params.delete(key))
  }
  if (fromKey === "tests" && toKey !== "tests") {
    clearTestSessionsQueryParams(params)
  }
}

/** Segment-based so percent-encoded build ids still resolve. */
function resolveLeafTab(pathname, search) {
  const segments = pathname.split("/").filter(Boolean)
  const buildsIndex = segments.lastIndexOf("builds")
  const suffix =
    buildsIndex === -1 ? "" : segments.slice(buildsIndex + 2).join("/")
  if (suffix === "impact" || suffix === "comparison") {
    const section = new URLSearchParams(search).get("section")
    return section === "impacted-tests" ? "impacted-tests" : "changes"
  }
  if (suffix === "quality-gates") {
    return "quality-gates"
  }
  return REPORT_TABS.find((tab) => tab.path === suffix)?.key ?? "quality-gates"
}

export const BuildDetailLayout = () => {
  const { groupId, appId, buildId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const buildBasePath = `/metrics/${groupId}/apps/${appId}/builds/${encodeURIComponent(buildId)}`

  const [build, setBuild] = useState(null)
  const [loading, setLoading] = useState(true)
  const [sessionStats, setSessionStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(false)
  const [similarBuilds, setSimilarBuilds] = useState([])
  const [baselineBuild, setBaselineBuild] = useState()
  const [pickerOpen, setPickerOpen] = useState(false)
  const [baselineLoading, setBaselineLoading] = useState(false)
  const [similarLoading, setSimilarLoading] = useState(false)

  const {
    baselineBuildId,
    branches,
    envIds,
    testResults,
    testProjectIds,
    includeOtherBuilds,
    packageName,
    className,
    updateQueryParams,
    clearCoverageFilters,
  } = useBuildDetailSearchParams()
  const {
    testTaskIds,
    testProjectIds: sessionTestProjectIds,
    createdBys,
    results,
    updateQueryParams: updateSessionQueryParams,
    clearFilters: clearSessionFilters,
  } = useTestSessionsSearchParams()

  const activeKey = resolveLeafTab(location.pathname, location.search)
  const isCodeTab = activeKey === "code"
  const isChangesTab = activeKey === "changes"
  const isImpactedTestsTab = activeKey === "impacted-tests"
  const isTestsTab = activeKey === "tests"

  useEffect(() => {
    let cancelled = false

    const loadBuild = async () => {
      setLoading(true)
      try {
        const detail = await API.getBuildDetail(groupId, appId, buildId)
        if (!cancelled) {
          setBuild(detail)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch build. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadBuild()
    return () => {
      cancelled = true
    }
  }, [groupId, appId, buildId])

  useEffect(() => {
    let cancelled = false

    const loadStats = async () => {
      setStatsLoading(true)
      try {
        const data = await API.getBuildTestSessionStats(groupId, appId, buildId)
        if (!cancelled) {
          setSessionStats(data)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch test session stats. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setStatsLoading(false)
        }
      }
    }

    loadStats()
    return () => {
      cancelled = true
    }
  }, [groupId, appId, buildId])

  const loadSimilarBuilds = useCallback(async () => {
    if (!buildId) {
      return
    }
    setSimilarLoading(true)
    try {
      const data = await API.getSimilarBuilds(groupId, appId, buildId)
      setSimilarBuilds(data)
    } catch (error) {
      message.error(`Failed to fetch similar builds. ${error?.message}`)
    } finally {
      setSimilarLoading(false)
    }
  }, [groupId, appId, buildId])

  const handleOpenPicker = useCallback(() => {
    setPickerOpen(true)
    loadSimilarBuilds()
  }, [loadSimilarBuilds])

  useEffect(() => {
    if (!baselineBuildId) {
      setBaselineBuild(undefined)
      return undefined
    }

    let cancelled = false

    const loadBaselineBuild = async () => {
      setBaselineLoading(true)
      try {
        const detail = await API.getBuildDetail(groupId, appId, baselineBuildId)
        if (!cancelled) {
          setBaselineBuild(detail)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch baseline build. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setBaselineLoading(false)
        }
      }
    }

    loadBaselineBuild()
    return () => {
      cancelled = true
    }
  }, [groupId, appId, baselineBuildId])

  useEffect(() => {
    if (baselineBuildId && similarBuilds.length === 0) {
      loadSimilarBuilds()
    }
  }, [baselineBuildId, similarBuilds.length, loadSimilarBuilds])

  useEffect(() => {
    if (activeKey === "code" || (!packageName && !className)) {
      return
    }
    const params = new URLSearchParams(location.search)
    let changed = false
    COVERAGE_SCOPE_KEYS.forEach((key) => {
      if (params.has(key)) {
        params.delete(key)
        changed = true
      }
    })
    if (!changed) {
      return
    }
    const search = params.toString()
    navigate(
      { pathname: location.pathname, search: search ? `?${search}` : "" },
      { replace: true }
    )
  }, [activeKey, packageName, className, location.pathname, location.search, navigate])

  const selectedBaselineBuild = useMemo(() => {
    const fromSimilar = similarBuilds.find((item) => item.buildId === baselineBuildId)
    if (baselineBuild && fromSimilar) {
      return {
        ...fromSimilar,
        ...baselineBuild,
        identityRatio: fromSimilar.identityRatio,
      }
    }
    return fromSimilar ?? baselineBuild
  }, [similarBuilds, baselineBuildId, baselineBuild])

  const navigateToTab = useCallback(
    (key, { focus, section } = {}) => {
      const tab = REPORT_TABS.find((item) => item.key === key)
      if (!tab || tab.disabled) {
        return
      }
      const target = tab.path ? `${buildBasePath}/${tab.path}` : buildBasePath
      const params = new URLSearchParams(location.search)
      applyTabQueryCleanup(params, activeKey, key)
      if (key === "changes" || key === "impacted-tests") {
        params.set("section", section || key)
      }
      const search = params.toString()
      navigate(
        { pathname: target, search: search ? `?${search}` : "" },
        focus ? { state: { focus, focusNonce: Date.now() } } : undefined
      )
      if (IMPACT_TABS.has(key) && !baselineBuildId) {
        handleOpenPicker()
      }
    },
    [activeKey, baselineBuildId, buildBasePath, handleOpenPicker, location.search, navigate]
  )

  const openSection = useCallback(
    (target) => {
      navigateToTab(target.tab, { focus: target.focus, section: target.section })
    },
    [navigateToTab]
  )

  const exclusionsHref = `/metrics/${groupId}/apps/${encodeURIComponent(appId)}/method-ignore-rules?buildId=${encodeURIComponent(buildId)}`

  const qualityReport = useBuildQualityReport({
    build,
    baselineBuild: selectedBaselineBuild,
    onOpenBaselinePicker: handleOpenPicker,
    onOpenSection: openSection,
    testRunCount: sessionStats?.testRunCount,
    passedTestRunCount: sessionStats?.passedTestRunCount,
    failedTestRunCount: sessionStats?.failedTestRunCount,
    statsLoading,
    exclusionsHref,
  })

  const coverageScopeHint = baselineBuildId
    ? "Applies to coverage, change coverage, and the changes table."
    : undefined

  const coverageFiltersBar = (
    <BuildCoverageFiltersBar
      groupId={groupId}
      appId={appId}
      buildId={buildId}
      branches={branches}
      envIds={envIds}
      testResults={testResults}
      testProjectIds={testProjectIds}
      includeOtherBuilds={includeOtherBuilds}
      scopeHint={coverageScopeHint}
      onBranchesChange={(value) => updateQueryParams({ branches: value })}
      onEnvIdsChange={(value) => updateQueryParams({ envIds: value })}
      onTestResultsChange={(value) => updateQueryParams({ testResults: value })}
      onTestProjectIdsChange={(value) => updateQueryParams({ testProjectIds: value })}
      onIncludeOtherBuildsChange={(value) =>
        updateQueryParams({ includeOtherBuilds: value })
      }
      onClear={clearCoverageFilters}
    />
  )

  return (
    <div className="build-detail-layout">
      <AppQualityGateHeader {...qualityReport} mode="summary" />
      <Tabs
        className="build-detail-layout__tabs"
        activeKey={activeKey}
        items={REPORT_TABS.map(({ key, label }) => ({ key, label }))}
        onChange={navigateToTab}
      />
      {isCodeTab ? <BuildCoverageTipBanner /> : null}
      {isChangesTab ? <BuildChangesTipBanner /> : null}
      {isImpactedTestsTab ? <BuildImpactedTestsTipBanner /> : null}
      {isTestsTab ? <BuildTestsTipBanner /> : null}
      {TABS_WITH_COVERAGE_FILTERS.has(activeKey) ? coverageFiltersBar : null}
      {TABS_WITH_SESSION_FILTERS.has(activeKey) ? (
        <TestSessionsFiltersBar
          groupId={groupId}
          buildId={buildId}
          testTaskIds={testTaskIds}
          testProjectIds={sessionTestProjectIds}
          createdBys={createdBys}
          results={results}
          onTestTaskIdsChange={(value) => updateSessionQueryParams({ testTaskIds: value, page: 1 })}
          onTestProjectIdsChange={(value) =>
            updateSessionQueryParams({ testProjectIds: value, page: 1 })
          }
          onCreatedBysChange={(value) => updateSessionQueryParams({ createdBys: value, page: 1 })}
          onResultsChange={(value) => updateSessionQueryParams({ results: value, page: 1 })}
          onClear={clearSessionFilters}
        />
      ) : null}
      <Outlet
        context={{
          build,
          buildLoading: loading,
          baselineBuild: selectedBaselineBuild,
          baselineLoading,
          onOpenBaselinePicker: handleOpenPicker,
          sessionCount: sessionStats?.sessionCount,
          passedSessionCount: sessionStats?.passedSessionCount,
          failedSessionCount: sessionStats?.failedSessionCount,
          testRunCount: sessionStats?.testRunCount,
          passedTestRunCount: sessionStats?.passedTestRunCount,
          failedTestRunCount: sessionStats?.failedTestRunCount,
          statsLoading,
          exclusionsHref,
          qualityReport,
        }}
      />
      <BaselineBuildPickerDialog
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        builds={similarBuilds}
        selectedBuildId={baselineBuildId}
        loading={similarLoading}
        onSelect={(value) => updateQueryParams({ baselineBuildId: value })}
        onClear={() => updateQueryParams({ baselineBuildId: undefined })}
      />
    </div>
  )
}
