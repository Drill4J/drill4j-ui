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
import { message, Space, Typography } from "antd"
import { useParams } from "react-router-dom"
import { coverageUnitSlicesToChart } from "../../../../../components/charts/coverage-pie-chart"
import { CoverageTreemapCanvas } from "../../../../../components/charts/treemap-canvas"
import { BuildTabSkeleton } from "../../../../../components/metrics/build-tab-skeleton"
import { CoverageAppStructureTitle } from "../../../../../components/metrics/coverage-section-titles"
import { CoverageProgressBar } from "../../../../../components/metrics/coverage-progress-bars"
import {
  getBuildCoverageByMethods,
  getBuildCoverageByProbes,
  getChangesCoverageTreemap,
} from "../../../../../modules/metrics/api-metrics"
import { ComparisonChangesTable } from "./changes-table"
import { ComparisonChangesFilterChips } from "./comparison-changes-filter-chips"

/**
 * @param {{
 *   build: object,
 *   baselineBuild: object,
 *   coverageFilters?: { testResults?: string[], testProjectIds?: string[], envIds?: string[], branches?: string[] },
 *   baselineBuildId?: string,
 *   includeOtherBuilds?: boolean,
 *   changeTypes?: string[],
 *   hasImpactedTests?: boolean,
 *   methodSignature?: string,
 *   methodId?: string,
 *   testDefinitionId?: string,
 *   sortBy?: string,
 *   sortOrder?: string,
 *   initialPage?: number,
 *   initialPageSize?: number,
 *   onFilterChange: (updates: object) => void,
 *   onMethodSignatureChange: (value?: string) => void,
 *   onTestDefinitionIdChange?: (value?: string) => void,
 *   onSortChange: (sort: { sortBy?: string, sortOrder?: string }) => void,
 *   onViewImpactedTests: (signature: string) => void,
 *   onCopyMethodLink?: (payload: { signature: string, page: number, pageSize: number }) => void,
 *   onImpactedMethodsTotalChange?: (total: number) => void,
 * }} props
 */
export function ChangesSection({
  build,
  baselineBuild,
  coverageFilters,
  baselineBuildId,
  includeOtherBuilds = true,
  changeTypes,
  hasImpactedTests,
  methodSignature,
  methodId,
  testDefinitionId,
  sortBy,
  sortOrder,
  initialPage,
  initialPageSize,
  onFilterChange,
  onMethodSignatureChange,
  onTestDefinitionIdChange,
  onSortChange,
  onViewImpactedTests,
  onCopyMethodLink,
  onImpactedMethodsTotalChange,
}) {
  const { groupId, appId, buildId } = useParams()
  const [changeCoverage, setChangeCoverage] = useState(null)
  const [methodsCoverage, setMethodsCoverage] = useState(null)
  const [coverageLoading, setCoverageLoading] = useState(true)
  const [treemapRoots, setTreemapRoots] = useState([])
  const [treemapLoading, setTreemapLoading] = useState(true)

  useEffect(() => {
    if (!buildId || !baselineBuildId) {
      setChangeCoverage(null)
      setMethodsCoverage(null)
      setCoverageLoading(false)
      return undefined
    }

    let cancelled = false
    setCoverageLoading(true)

    Promise.all([
      getBuildCoverageByProbes(groupId, appId, buildId, { ...coverageFilters, baselineBuildId }),
      getBuildCoverageByMethods(groupId, appId, buildId, { ...coverageFilters, baselineBuildId }),
    ])
      .then(([probes, methods]) => {
        if (!cancelled) {
          setChangeCoverage(probes)
          setMethodsCoverage(methods)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          message.error(`Failed to fetch changes coverage. ${error?.message}`)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setCoverageLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [groupId, appId, baselineBuildId, buildId, coverageFilters])

  useEffect(() => {
    if (!buildId || !baselineBuildId) {
      setTreemapRoots([])
      setTreemapLoading(false)
      return undefined
    }

    let cancelled = false
    setTreemapLoading(true)

    getChangesCoverageTreemap(groupId, appId, buildId, baselineBuildId, {
      ...coverageFilters,
      includeOtherBuilds,
    })
      .then((data) => {
        if (!cancelled) {
          setTreemapRoots(data ?? [])
        }
      })
      .catch((error) => {
        if (!cancelled) {
          message.error(`Failed to fetch changes treemap. ${error?.message}`)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setTreemapLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [groupId, appId, baselineBuildId, buildId, coverageFilters, includeOtherBuilds])

  const showTreemapSkeleton = Boolean(baselineBuildId) && treemapLoading && treemapRoots.length === 0

  return (
    <Space
      direction="vertical"
      size={16}
      style={{ display: "flex", width: "100%", maxWidth: "100%", minWidth: 0 }}
    >
      <div>
        <Typography.Title level={5} className="build-total-coverage__title">
          Changes coverage
        </Typography.Title>
        <div className="coverage-progress-bars">
          <CoverageProgressBar
            title="Changed code coverage"
            coverageUnit="probes"
            slices={coverageUnitSlicesToChart(changeCoverage)}
            loading={coverageLoading}
          />
          <CoverageProgressBar
            title="Changed methods coverage"
            coverageUnit="methods"
            slices={coverageUnitSlicesToChart(methodsCoverage)}
            loading={coverageLoading}
            sliceLabel="count"
          />
        </div>
      </div>
      {baselineBuildId ? (
        <div id="build-changes-treemap" className="build-section-target">
          {showTreemapSkeleton ? (
            <BuildTabSkeleton kind="code" />
          ) : (
            <>
              <CoverageAppStructureTitle title="Changes coverage treemap" />
              <CoverageTreemapCanvas
                roots={treemapRoots}
                rootsLoading={treemapLoading}
              />
            </>
          )}
        </div>
      ) : null}
      <ComparisonChangesFilterChips
        changeTypes={changeTypes}
        hasImpactedTests={hasImpactedTests}
        onFilterChange={onFilterChange}
      />
      <ComparisonChangesTable
        build={build}
        baselineBuild={baselineBuild}
        coverageFilters={coverageFilters}
        includeOtherBuilds={includeOtherBuilds}
        changeTypes={changeTypes}
        hasImpactedTests={hasImpactedTests}
        methodSignature={methodSignature}
        methodId={methodId}
        testDefinitionId={testDefinitionId}
        sortBy={sortBy}
        sortOrder={sortOrder}
        initialPage={initialPage}
        initialPageSize={initialPageSize}
        onMethodSignatureChange={onMethodSignatureChange}
        onTestDefinitionIdChange={onTestDefinitionIdChange}
        onChangeTypesChange={(value) =>
          onFilterChange({
            changeTypes: value,
            hasImpactedTests: undefined,
            methodSignature: undefined,
            testDefinitionId: undefined,
          })
        }
        onSortChange={onSortChange}
        onViewImpactedTests={onViewImpactedTests}
        onCopyMethodLink={onCopyMethodLink}
        onImpactedMethodsTotalChange={onImpactedMethodsTotalChange}
      />
    </Space>
  )
}
