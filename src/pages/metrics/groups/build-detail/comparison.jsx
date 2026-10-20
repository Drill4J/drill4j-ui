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
import { useCallback, useEffect, useMemo, useRef } from "react"
import { Navigate, useLocation, useNavigate, useOutletContext, useParams } from "react-router-dom"
import {
  buildComparisonScopeUrl,
  copyScopeLinkToClipboard,
} from "../../../../modules/metrics/copy-scope-link"
import { buildComparisonSearchParams } from "../../../../modules/metrics/query-params"
import { ChangesSection } from "./comparison/changes-section"
import { ImpactedTestsSection } from "./comparison/impacted-tests-section"
import { useComparisonSearchParams } from "./use-comparison-search-params"
import { useSectionFocus } from "./use-section-focus"

export function BuildComparisonRedirect() {
  const { groupId, appId, buildId } = useParams()
  const location = useLocation()
  const section = new URLSearchParams(location.search).get("section")
  const leaf = section === "impacted-tests" ? "impacted-tests" : "changes"
  return (
    <Navigate
      replace
      to={{
        pathname: `/metrics/${groupId}/apps/${appId}/builds/${encodeURIComponent(buildId)}/${leaf}`,
        search: location.search,
      }}
    />
  )
}

export function BuildImpactPage() {
  const { baselineBuild } = useOutletContext() ?? {}
  if (!baselineBuild?.buildVersion) {
    return (
      <div className="build-impact-empty">
        <p>Select a baseline build to see code changes and impacted tests.</p>
      </div>
    )
  }
  return <BuildComparisonDetails />
}

export const BuildComparisonDetails = () => {
  const { build, baselineBuild: outletBaselineBuild } = useOutletContext() ?? {}
  const location = useLocation()
  const navigate = useNavigate()
  const {
    baselineBuildId,
    section,
    methodSignature,
    methodId,
    testDefinitionId,
    hasImpactedTests,
    sortBy,
    sortOrder,
    changeTypes,
    page: urlPage,
    pageSize: urlPageSize,
    branches,
    envIds,
    testResults,
    testProjectIds,
    includeOtherBuilds,
    coverageFilters,
    updateQueryParams,
  } = useComparisonSearchParams()

  const baselineBuild = outletBaselineBuild
  const sectionTabsRef = useRef(null)
  const pathSection = location.pathname.endsWith("/impacted-tests") ? "impacted-tests" : "changes"

  useEffect(() => {
    if (section !== pathSection) {
      updateQueryParams({ section: pathSection })
    }
  }, [pathSection, section, updateQueryParams])

  useSectionFocus("changes", sectionTabsRef, pathSection === "changes")
  useSectionFocus("impacted-tests", sectionTabsRef, pathSection === "impacted-tests")

  const queryState = useMemo(
    () => ({
      baselineBuildId,
      section,
      methodSignature,
      methodId,
      testDefinitionId,
      hasImpactedTests: hasImpactedTests || undefined,
      sortBy,
      sortOrder,
      changeTypes,
      page: urlPage,
      pageSize: urlPageSize,
      branches,
      envIds,
      testResults,
      testProjectIds,
      includeOtherBuilds,
    }),
    [
      baselineBuildId,
      branches,
      changeTypes,
      envIds,
      hasImpactedTests,
      includeOtherBuilds,
      methodId,
      methodSignature,
      section,
      sortBy,
      sortOrder,
      testDefinitionId,
      testResults,
      testProjectIds,
      urlPage,
      urlPageSize,
    ]
  )

  const copyMethodLink = useCallback(
    (scopeUpdates) => {
      const url = buildComparisonScopeUrl(location.pathname, { ...queryState, ...scopeUpdates })
      copyScopeLinkToClipboard(url)
    },
    [location.pathname, queryState]
  )

  const handleCopyMethodLink = useCallback(
    ({ signature, page, pageSize }) => {
      copyMethodLink({
        methodId: signature,
        section: "changes",
        page,
        pageSize,
      })
    },
    [copyMethodLink]
  )

  const openSection = useCallback(
    (leaf, updates) => {
      const params = buildComparisonSearchParams({
        ...queryState,
        ...updates,
        section: leaf,
      })
      const parts = location.pathname.split("/")
      const buildsIndex = parts.lastIndexOf("builds")
      const pathname =
        buildsIndex >= 0 && parts[buildsIndex + 1]
          ? `${parts.slice(0, buildsIndex + 2).join("/")}/${leaf}`
          : location.pathname
      navigate({ pathname, search: `?${params.toString()}` })
    },
    [location.pathname, navigate, queryState]
  )

  const goToImpactedTests = useCallback(
    (signature) => {
      openSection("impacted-tests", {
        methodSignature: signature,
        testDefinitionId: undefined,
        changeTypes: undefined,
        hasImpactedTests: undefined,
      })
      sectionTabsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" })
    },
    [openSection]
  )

  return (
    <div className="build-comparison-details">
      <div
        id={pathSection === "impacted-tests" ? "build-impacted-tests" : "build-impact-changes"}
        ref={sectionTabsRef}
        className="build-section-target"
      >
        {build?.buildVersion && baselineBuild?.buildVersion && pathSection === "impacted-tests" ? (
          <ImpactedTestsSection
            build={build}
            baselineBuild={baselineBuild}
            methodSignature={methodSignature}
            coverageFilters={coverageFilters}
            onMethodSignatureChange={(value) => updateQueryParams({ methodSignature: value })}
            onViewMethodsForTest={(testDefinitionIdValue) =>
              openSection("changes", {
                testDefinitionId: testDefinitionIdValue,
                methodSignature: undefined,
              })
            }
            onTotalChange={() => {}}
          />
        ) : build?.buildVersion && baselineBuild?.buildVersion ? (
          <ChangesSection
            build={build}
            baselineBuild={baselineBuild}
            coverageFilters={coverageFilters}
            baselineBuildId={baselineBuildId}
            includeOtherBuilds={includeOtherBuilds}
            changeTypes={changeTypes}
            hasImpactedTests={hasImpactedTests}
            methodSignature={methodSignature}
            methodId={methodId}
            testDefinitionId={testDefinitionId}
            sortBy={sortBy}
            sortOrder={sortOrder}
            initialPage={urlPage}
            initialPageSize={urlPageSize}
            onFilterChange={updateQueryParams}
            onMethodSignatureChange={(value) => updateQueryParams({ methodSignature: value })}
            onTestDefinitionIdChange={(value) => updateQueryParams({ testDefinitionId: value })}
            onSortChange={({ sortBy: nextSortBy, sortOrder: nextSortOrder }) =>
              updateQueryParams({ sortBy: nextSortBy, sortOrder: nextSortOrder })
            }
            onViewImpactedTests={goToImpactedTests}
            onCopyMethodLink={handleCopyMethodLink}
          />
        ) : null}
      </div>
    </div>
  )
}
