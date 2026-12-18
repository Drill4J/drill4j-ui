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
import { message, Typography } from "antd"
import { useLocation, useParams } from "react-router-dom"
import { coverageUnitSlicesToChart } from "../../../../components/charts/coverage-pie-chart"
import { CoverageTreemapCanvas } from "../../../../components/charts/treemap-canvas"
import { CoverageProgressBar } from "../../../../components/metrics/coverage-progress-bars"
import {
  CoverageAppStructureTitle,
  CoveragePackagesTitle,
} from "../../../../components/metrics/coverage-section-titles"
import { CoverageTables } from "../../../../components/metrics/coverage-tables"
import { getBuildCoverageByMethods, getBuildCoverageByProbes, getCoverageTreemap } from "../../../../modules/metrics/api-metrics"
import { buildCoverageScopeUrl, copyScopeLinkToClipboard } from "../../../../modules/metrics/copy-scope-link"
import { BuildTabSkeleton } from "../../../../components/metrics/build-tab-skeleton"
import { useBuildDetailSearchParams } from "./use-build-detail-search-params"
import { useSectionFocusRef } from "./use-section-focus"

function buildClassKey(packageName, className) {
  if (!className) {
    return undefined
  }
  return packageName ? `${packageName}/${className}` : className
}

export const BuildCoverageSection = () => {
  const { groupId, appId, buildId } = useParams()
  const location = useLocation()
  const {
    baselineBuildId,
    coverageFilters,
    includeOtherBuilds,
    branches,
    envIds,
    packageName,
    className,
    methodId,
    sortBy,
    sortOrder,
    methodsSortBy,
    methodsSortOrder,
    updateQueryParams,
  } = useBuildDetailSearchParams()

  const [treemapRoots, setTreemapRoots] = useState([])
  const [treemapLoading, setTreemapLoading] = useState(true)
  const [probesCoverage, setProbesCoverage] = useState(null)
  const [methodsCoverage, setMethodsCoverage] = useState(null)
  const [coverageLoading, setCoverageLoading] = useState(true)
  const treemapRef = useSectionFocusRef("treemap")
  const packagesRef = useSectionFocusRef("packages")
  const [scrollToPackageKey, setScrollToPackageKey] = useState()
  const [scrollToClassKey, setScrollToClassKey] = useState()
  const [scrollToMethod, setScrollToMethod] = useState()

  const treemapFilters = useMemo(
    () => ({ ...coverageFilters, includeOtherBuilds }),
    [coverageFilters, includeOtherBuilds]
  )

  useEffect(() => {
    let cancelled = false

    setTreemapLoading(true)
    getCoverageTreemap(groupId, appId, buildId, treemapFilters)
      .then((data) => {
        if (!cancelled) {
          setTreemapRoots(data)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          message.error(`Failed to fetch coverage treemap. ${error?.message}`)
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
  }, [groupId, appId, buildId, treemapFilters])

  useEffect(() => {
    let cancelled = false
    setCoverageLoading(true)

    Promise.all([
      getBuildCoverageByProbes(groupId, appId, buildId, coverageFilters),
      getBuildCoverageByMethods(groupId, appId, buildId, coverageFilters),
    ])
      .then(([probes, methods]) => {
        if (!cancelled) {
          setProbesCoverage(probes)
          setMethodsCoverage(methods)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          message.error(`Failed to fetch build coverage. ${error?.message}`)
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
  }, [groupId, appId, buildId, coverageFilters])

  // Scroll/highlight from URL scope only once when treemap data first becomes available.
  useEffect(() => {
    if (treemapLoading || !treemapRoots.length) {
      return
    }

    if (methodId && className) {
      setScrollToMethod({
        methodId,
        classKey: buildClassKey(packageName, className),
      })
      return
    }

    if (className) {
      setScrollToClassKey(buildClassKey(packageName, className))
      return
    }

    if (packageName) {
      setScrollToPackageKey(packageName)
    }
  }, [treemapLoading, treemapRoots])

  const handlePackageNavigate = useCallback((packageKey) => {
    setScrollToPackageKey(packageKey)
  }, [])

  const handleScrollToPackageHandled = useCallback(() => {
    setScrollToPackageKey(undefined)
  }, [])

  const handleClassNavigate = useCallback((classKey) => {
    setScrollToClassKey(classKey)
  }, [])

  const handleScrollToClassHandled = useCallback(() => {
    setScrollToClassKey(undefined)
  }, [])

  const handleMethodNavigate = useCallback(({ methodId, classKey }) => {
    setScrollToMethod({ methodId, classKey })
  }, [])

  const handleScrollToMethodHandled = useCallback(() => {
    setScrollToMethod(undefined)
  }, [])

  const queryState = useMemo(
    () => ({
      baselineBuildId,
      branches,
      envIds,
      includeOtherBuilds,
      packageName,
      className,
      methodId,
      sortBy,
      sortOrder,
      methodsSortBy,
      methodsSortOrder,
    }),
    [
      baselineBuildId,
      branches,
      className,
      envIds,
      includeOtherBuilds,
      methodId,
      methodsSortBy,
      methodsSortOrder,
      packageName,
      sortBy,
      sortOrder,
    ]
  )

  const copyScopeLink = useCallback(
    (scopeUpdates) => {
      const url = buildCoverageScopeUrl(location.pathname, { ...queryState, ...scopeUpdates })
      copyScopeLinkToClipboard(url)
    },
    [location.pathname, queryState]
  )

  const handlePackageSelect = useCallback(
    (nextPackageName) => {
      const updates = {
        packageName: nextPackageName,
        className: undefined,
        methodId: undefined,
        sortBy: undefined,
        sortOrder: undefined,
        methodsSortBy: undefined,
        methodsSortOrder: undefined,
      }
      updateQueryParams(updates)
      copyScopeLink(updates)
    },
    [copyScopeLink, updateQueryParams]
  )

  const handlePackageToggle = useCallback(
    (nextPackageName) => {
      updateQueryParams({
        packageName: nextPackageName,
        className: undefined,
        methodId: undefined,
        ...(nextPackageName !== packageName
          ? {
              sortBy: undefined,
              sortOrder: undefined,
              methodsSortBy: undefined,
              methodsSortOrder: undefined,
            }
          : {}),
      })
    },
    [packageName, updateQueryParams]
  )

  const handleClassSelect = useCallback(
    ({ packageName: nextPackageName, className: nextClassName }) => {
      const updates = {
        packageName: nextPackageName,
        className: nextClassName,
        methodId: undefined,
      }
      updateQueryParams(updates)
      copyScopeLink(updates)
    },
    [copyScopeLink, updateQueryParams]
  )

  const handleClassToggle = useCallback(
    ({ packageName: nextPackageName, className: nextClassName }) => {
      updateQueryParams({
        packageName: nextPackageName,
        className: nextClassName,
        methodId: undefined,
        ...(nextClassName !== className || !nextClassName
          ? { methodsSortBy: undefined, methodsSortOrder: undefined }
          : {}),
      })
    },
    [className, updateQueryParams]
  )

  const handleMethodSelect = useCallback(
    (scope) => {
      updateQueryParams(scope)
      copyScopeLink(scope)
    },
    [copyScopeLink, updateQueryParams]
  )

  const handleMethodToggle = useCallback(
    (scope) => {
      updateQueryParams(scope)
    },
    [updateQueryParams]
  )

  const handleClassesSortChange = useCallback(
    ({ sortBy: nextSortBy, sortOrder: nextSortOrder }) => {
      updateQueryParams({
        sortBy: nextSortBy,
        sortOrder: nextSortOrder,
      })
    },
    [updateQueryParams]
  )

  const handleMethodsSortChange = useCallback(
    ({ sortBy: nextSortBy, sortOrder: nextSortOrder }) => {
      updateQueryParams({
        methodsSortBy: nextSortBy,
        methodsSortOrder: nextSortOrder,
      })
    },
    [updateQueryParams]
  )

  const showCodeSkeleton = treemapLoading && treemapRoots.length === 0

  return (
    <>
      <Typography.Title level={5} className="build-total-coverage__title">
        Total coverage
      </Typography.Title>
      <div className="coverage-progress-bars">
        <CoverageProgressBar
          title="Code coverage"
          coverageUnit="probes"
          slices={coverageUnitSlicesToChart(probesCoverage)}
          loading={coverageLoading}
        />
        <CoverageProgressBar
          title="Methods coverage"
          coverageUnit="methods"
          slices={coverageUnitSlicesToChart(methodsCoverage)}
          loading={coverageLoading}
          sliceLabel="count"
        />
      </div>

      <div ref={treemapRef} id="build-coverage-treemap" className="build-section-target">
        {showCodeSkeleton ? (
          <BuildTabSkeleton kind="code" />
        ) : (
          <>
        <CoverageAppStructureTitle />
        <CoverageTreemapCanvas
          roots={treemapRoots}
          rootsLoading={treemapLoading}
          onPackageNavigate={handlePackageNavigate}
          onPackageSelect={handlePackageToggle}
          onClassNavigate={handleClassNavigate}
          onClassSelect={handleClassToggle}
          onMethodNavigate={handleMethodNavigate}
        onMethodSelect={handleMethodToggle}
      />
          </>
        )}
      </div>

      {showCodeSkeleton ? null : (
      <div
        ref={packagesRef}
        id="build-coverage-packages"
        className="build-section-target"
        style={{ marginTop: 24 }}
      >
        <CoveragePackagesTitle />
        <CoverageTables
          groupId={groupId}
          appId={appId}
          buildId={buildId}
          coverageFilters={coverageFilters}
          treemapRoots={treemapRoots}
          treemapLoading={treemapLoading}
          scrollToPackageKey={scrollToPackageKey}
          onScrollToPackageHandled={handleScrollToPackageHandled}
          scrollToClassKey={scrollToClassKey}
          onScrollToClassHandled={handleScrollToClassHandled}
          scrollToMethod={scrollToMethod}
          onScrollToMethodHandled={handleScrollToMethodHandled}
          onPackageToggle={handlePackageToggle}
          onClassToggle={handleClassToggle}
          onPackageSelect={handlePackageSelect}
          onClassSelect={handleClassSelect}
          onMethodSelect={handleMethodSelect}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onClassesSortChange={handleClassesSortChange}
          scopedPackageName={packageName}
          scopedClassName={className}
          methodsSortBy={methodsSortBy}
          methodsSortOrder={methodsSortOrder}
          onMethodsSortChange={handleMethodsSortChange}
          includeOtherBuilds={includeOtherBuilds}
        />
      </div>
      )}
    </>
  )
}
