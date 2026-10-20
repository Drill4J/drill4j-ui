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
import { CloseOutlined } from "@ant-design/icons"
import { Typography } from "antd"
import { useOutletContext } from "react-router-dom"
import { AppsReportTable } from "./apps-report-table"
import {
  changeCoverageRatio,
  coverageRatio,
} from "./quality-gate"
import { TestsReportTable } from "./tests-report-table"
import "./release-tracks.css"

const { Text } = Typography

function projectMatchesTestFilter(project, testFilter) {
  const apps = project.apps ?? []
  if (testFilter === "neverExecuted") {
    return apps.some((row) => (row.neverExecuted ?? 0) > 0)
  }
  if (testFilter === "failed") {
    return apps.some((row) => (row.failed ?? 0) > 0)
  }
  if (testFilter === "testsFailed") {
    return apps.some((row) => (row.testsFailed ?? 0) > 0)
  }
  return false
}

function useMilestoneContext() {
  return useOutletContext()
}

export function MilestoneApplicationsPage() {
  const {
    groupId,
    appTiles,
    testProjectTiles,
    hasImpact,
    qualityGate,
    appQualityGates,
    serviceFilter,
    onServiceFilterChange,
  } = useMilestoneContext()

  const isAppFailing = (app) => {
    if (serviceFilter === "coverage") {
      return coverageRatio(app.coverage) * 100 < qualityGate.serviceCoverage
    }
    if (serviceFilter === "change") {
      return changeCoverageRatio(app.changeCoverage) * 100 < qualityGate.serviceChangeCoverage
    }
    if (serviceFilter === "appGateOverall") {
      return appQualityGates.byApp[app.appId]?.overall !== "pass"
    }
    if (serviceFilter === "appGateImpact") {
      return appQualityGates.byApp[app.appId]?.impact !== "pass"
    }
    return false
  }

  const visibleAppTiles = serviceFilter
    ? appTiles.filter((app) => isAppFailing(app))
    : appTiles

  return (
    <div className="release-tracks-report">
      <div className="release-tracks-report__list">
        {serviceFilter ? (
          <div className="release-tracks-report__filter-bar" role="status">
            <span className="release-tracks-report__filter-bar-text">
              {serviceFilter === "appGateOverall" || serviceFilter === "appGateImpact" ? (
                <>
                  Showing <b>{visibleAppTiles.length}</b> apps that are failing their{" "}
                  {serviceFilter === "appGateOverall" ? "overall testing" : "impact testing"}{" "}
                  quality gate
                </>
              ) : (
                <>
                  Showing <b>{visibleAppTiles.length}</b> apps below the{" "}
                  {serviceFilter === "coverage" ? "coverage %" : "change coverage"} target
                </>
              )}
            </span>
            <button
              type="button"
              className="release-tracks-report__filter-bar-dismiss"
              aria-label="Clear apps filter"
              onClick={() => onServiceFilterChange(null)}
            >
              <CloseOutlined />
            </button>
          </div>
        ) : null}

        <AppsReportTable
          apps={visibleAppTiles}
          testProjects={testProjectTiles}
          showChangeCoverage={hasImpact}
          groupId={groupId}
          qualityGate={qualityGate}
        />
      </div>
    </div>
  )
}

export function MilestoneTestsPage() {
  const {
    testProjectTiles,
    hasImpact,
    testFilter,
    onTestFilterChange,
  } = useMilestoneContext()

  const visibleTestProjectTiles = testFilter
    ? testProjectTiles.filter((project) =>
        projectMatchesTestFilter(project, testFilter)
      )
    : testProjectTiles

  return (
    <div className="release-tracks-report">
      <div className="release-tracks-report__list">
        {testFilter ? (
          <div className="release-tracks-report__filter-bar" role="status">
            <span className="release-tracks-report__filter-bar-text">
              Showing <b>{visibleTestProjectTiles.length}</b>{" "}
              {testFilter === "neverExecuted"
                ? "test projects with missed impacted tests"
                : testFilter === "testsFailed"
                  ? "test projects with failed tests"
                  : "test projects with failed impacted tests"}
            </span>
            <button
              type="button"
              className="release-tracks-report__filter-bar-dismiss"
              aria-label="Clear test project filter"
              onClick={() => onTestFilterChange(null)}
            >
              <CloseOutlined />
            </button>
          </div>
        ) : null}

        {testProjectTiles.length ? (
          <TestsReportTable projects={visibleTestProjectTiles} showImpact={hasImpact} />
        ) : (
          <Text type="secondary">
            No in-track comparison yet. Impact appears automatically when the next milestone is created on this track.
          </Text>
        )}
      </div>
    </div>
  )
}

