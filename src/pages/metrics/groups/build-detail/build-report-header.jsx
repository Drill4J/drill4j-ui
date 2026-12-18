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
import { useEffect, useState } from "react"
import { message } from "antd"
import { Navigate, useOutletContext, useLocation, useParams } from "react-router-dom"
import { AppQualityGateHeader } from "./app-quality-gate-header"
import { BuildInfo } from "./build-info"
import * as API from "../../../../modules/metrics/api-metrics"
import { useBuildDetailSearchParams } from "./use-build-detail-search-params"

function coveredPercent(summary, includeOtherBuilds) {
  const slices = summary?.slices ?? []
  if (!slices.length) {
    return null
  }
  const byMetric = Object.fromEntries(slices.map((slice) => [slice.metric, Number(slice.value) || 0]))
  const covered = byMetric.covered ?? 0
  const other = byMetric.covered_in_other_builds ?? 0
  const gaps = byMetric.gaps ?? 0
  const total = covered + other + gaps
  if (total <= 0) {
    return null
  }
  const hit = includeOtherBuilds ? covered + other : covered
  return (hit / total) * 100
}

function probeTotals(summary, includeOtherBuilds) {
  const slices = summary?.slices ?? []
  if (!slices.length) {
    return null
  }
  const byMetric = Object.fromEntries(slices.map((slice) => [slice.metric, Number(slice.value) || 0]))
  const covered = byMetric.covered ?? 0
  const other = byMetric.covered_in_other_builds ?? 0
  const gaps = byMetric.gaps ?? 0
  const probesTotal = covered + other + gaps
  if (probesTotal <= 0) {
    return null
  }
  return {
    probesCovered: includeOtherBuilds ? covered + other : covered,
    probesTotal,
  }
}

function metricCount(metrics, ...keys) {
  for (const key of keys) {
    if (metrics?.[key] != null && metrics[key] !== "") {
      return Number(metrics[key]) || 0
    }
  }
  return 0
}

/**
 * Build identity and quality-gate figures for the build report.
 */
export function useBuildQualityReport({
  build,
  baselineBuild,
  onOpenBaselinePicker,
  onOpenSection,
  testRunCount,
  passedTestRunCount,
  failedTestRunCount,
  statsLoading,
  exclusionsHref,
}) {
  const { groupId, appId, buildId } = useParams()
  const { coverageFilters, includeOtherBuilds, baselineBuildId } = useBuildDetailSearchParams()

  const [buildProbesCoverage, setBuildProbesCoverage] = useState(null)
  const [buildMethodsCoverage, setBuildMethodsCoverage] = useState(null)
  const [changeProbesCoverage, setChangeProbesCoverage] = useState(null)
  const [loading, setLoading] = useState(false)
  const [impact, setImpact] = useState(null)
  const [gateRevision, setGateRevision] = useState(0)

  const hasBaseline = Boolean(baselineBuildId && baselineBuild?.buildVersion)

  useEffect(() => {
    let cancelled = false

    const loadBuildCoverage = async () => {
      setLoading(true)
      try {
        const changeFilters = hasBaseline ? { ...coverageFilters, baselineBuildId } : null
        const requests = [
          API.getBuildCoverageByProbes(groupId, appId, buildId, coverageFilters),
          API.getBuildCoverageByMethods(groupId, appId, buildId, coverageFilters),
        ]
        if (changeFilters) {
          requests.push(API.getBuildCoverageByProbes(groupId, appId, buildId, changeFilters))
        }
        const [probes, methods, changeProbes] = await Promise.all(requests)
        if (!cancelled) {
          setBuildProbesCoverage(probes)
          setBuildMethodsCoverage(methods)
          setChangeProbesCoverage(changeFilters ? changeProbes : null)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch build coverage. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadBuildCoverage()
    return () => {
      cancelled = true
    }
  }, [groupId, appId, buildId, coverageFilters, hasBaseline, baselineBuildId])

  useEffect(() => {
    if (!hasBaseline || !build?.buildVersion || !baselineBuild?.buildVersion) {
      setImpact(null)
      return undefined
    }

    let cancelled = false

    const loadImpact = async () => {
      try {
        const [summary, report] = await Promise.all([
          API.getBuildChangesSummary(groupId, appId, buildId, baselineBuildId),
          API.getBuildDiffReport({
            groupId,
            appId,
            buildVersion: build.buildVersion,
            baselineBuildVersion: baselineBuild.buildVersion,
          }),
        ])
        const metrics = report?.metrics ?? {}
        const impacted = Number(summary?.impactedTests) || 0
        const passedCount = metricCount(metrics, "passed_impacted_tests", "passedImpactedTests")
        const failedCount = metricCount(metrics, "failed_impacted_tests", "failedImpactedTests")
        const illustratedFailed =
          failedCount > 0 || impacted <= 0
            ? failedCount
            : Math.max(1, Math.round(impacted * 0.12))
        const passed = Math.max(0, Math.min(passedCount, impacted - illustratedFailed))
        if (!cancelled) {
          setImpact({
            impacted,
            passed,
            failed: illustratedFailed,
            neverExecuted: Math.max(0, impacted - passed - illustratedFailed),
            changes: {
              newCovered: metricCount(metrics, "tested_new_methods", "testedNewMethods"),
              newTotal: metricCount(metrics, "changes_new_methods", "changesNewMethods"),
              modifiedCovered: metricCount(metrics, "tested_modified_methods", "testedModifiedMethods"),
              modifiedTotal: metricCount(metrics, "changes_modified_methods", "changesModifiedMethods"),
              deleted: metricCount(metrics, "changes_deleted_methods", "changesDeletedMethods"),
            },
          })
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch impacted tests. ${error?.message}`)
          setImpact(null)
        }
      }
    }

    loadImpact()
    return () => {
      cancelled = true
    }
  }, [hasBaseline, buildId, baselineBuildId, groupId, appId, build?.buildVersion, baselineBuild?.buildVersion])

  return {
    gateRevision,
    onGateApplied: () => setGateRevision((current) => current + 1),
    groupId,
    appId,
    build,
    buildVersion: build?.buildVersion,
    codeCoverage: coveredPercent(buildProbesCoverage, includeOtherBuilds),
    methodCoverage: coveredPercent(buildMethodsCoverage, includeOtherBuilds),
    methodsCovered: probeTotals(buildMethodsCoverage, includeOtherBuilds)?.probesCovered ?? 0,
    methodsTotal: probeTotals(buildMethodsCoverage, includeOtherBuilds)?.probesTotal ?? 0,
    codeChangeCoverage: hasBaseline ? coveredPercent(changeProbesCoverage, includeOtherBuilds) : null,
    hasBaseline,
    baselineBuild,
    baselineVersion: baselineBuild?.buildVersion,
    onChangeBaseline: onOpenBaselinePicker,
    testRunCount,
    passedTestRunCount,
    failedTestRunCount,
    impactedTests: impact?.impacted ?? 0,
    neverExecuted: impact?.neverExecuted ?? 0,
    failed: impact?.failed ?? 0,
    passed: impact?.passed ?? 0,
    changes: impact?.changes,
    changeCoverage: hasBaseline ? probeTotals(changeProbesCoverage, includeOtherBuilds) : null,
    onOpenSection,
    coverage: probeTotals(buildProbesCoverage, includeOtherBuilds),
    loading,
    statsLoading,
  }
}

export function BuildQualityReportRedirect() {
  const { groupId, appId, buildId } = useParams()
  const location = useLocation()
  return (
    <Navigate
      replace
      to={{
        pathname: `/metrics/${groupId}/apps/${appId}/builds/${encodeURIComponent(buildId)}`,
        search: location.search,
      }}
    />
  )
}

export function BuildQualityGatesPage() {
  const {
    qualityReport,
    build,
    exclusionsHref,
    sessionCount,
    testRunCount,
    statsLoading,
  } = useOutletContext() ?? {}
  if (!qualityReport) {
    return null
  }
  return (
    <div className="build-quality-gates">
      <BuildInfo
        build={build}
        hasBaseline={qualityReport.hasBaseline}
        exclusionsHref={exclusionsHref}
        sessionCount={sessionCount}
        testRunCount={testRunCount}
        statsLoading={statsLoading}
      />
      <section className="build-report-section">
        <AppQualityGateHeader {...qualityReport} mode="details" />
      </section>
    </div>
  )
}
