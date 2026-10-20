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
import { useCallback, useMemo, useState } from "react"
import { Tabs } from "antd"
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom"
import { appSectionQualityGates } from "./apps-report-table"
import { MilestoneOverview, buildGateSummary } from "./milestone-overview"
import { MILESTONE_TABS, resolveMilestoneTab } from "./milestone-tabs"
import {
  DEFAULT_QUALITY_GATE,
  evaluateQualityGate,
} from "./quality-gate"
import {
  MOCK_MILESTONES,
  MOCK_TEST_PROJECT_ROWS,
  MOCK_TEST_PROJECTS,
  getMilestone,
  getPreviousMilestone,
  getTrack,
} from "./mock-data"
import "../build-detail/build-detail-layout.css"
import "./release-tracks.css"

export function MilestoneDetailLayout() {
  const { groupId, trackId, milestoneId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const milestoneBasePath = `/metrics/${groupId}/release-tracks/${encodeURIComponent(trackId)}/milestones/${encodeURIComponent(milestoneId)}`

  const milestone =
    getMilestone(trackId, milestoneId) ??
    MOCK_MILESTONES.find((item) => item.impact) ??
    MOCK_MILESTONES[1]
  const track = getTrack(milestone.trackId)
  const previous = getPreviousMilestone(milestone)
  const displayVersion = location.state?.mockVersion || milestone.version

  const [baselineId, setBaselineId] = useState(previous?.id)
  const [qualityGate, setQualityGate] = useState(DEFAULT_QUALITY_GATE)
  const [serviceFilter, setServiceFilter] = useState(null)
  const [testFilter, setTestFilter] = useState(null)

  const baseline = MOCK_MILESTONES.find((item) => item.id === baselineId) ?? null
  const hasImpact = Boolean(baseline && milestone.impact)
  const activeKey = resolveMilestoneTab(location.pathname)

  const baselineOptions = useMemo(
    () =>
      MOCK_MILESTONES.filter((item) => item.id !== milestone.id).map((item) => {
        const otherTrack = getTrack(item.trackId)
        return {
          key: item.id,
          label: item.version,
          group: otherTrack?.name ?? item.trackId,
        }
      }),
    [milestone.id]
  )

  const baselineByApp = useMemo(
    () => Object.fromEntries((baseline?.apps ?? []).map((app) => [app.appId, app.buildId])),
    [baseline]
  )

  const appTiles = useMemo(
    () =>
      (milestone.appRows ?? milestone.apps).map((app) => ({
        ...app,
        baselineBuildId: app.baselineBuildId ?? baselineByApp[app.appId] ?? null,
      })),
    [milestone, baselineByApp]
  )
  const testProjectTiles = milestone.testProjectRows ?? MOCK_TEST_PROJECT_ROWS
  const testProjects = milestone.testProjects ?? MOCK_TEST_PROJECTS

  const summary = useMemo(
    () => buildGateSummary(appTiles, testProjects, milestone.coverage, milestone.impact),
    [appTiles, milestone, testProjects]
  )
  const qualityGateResult = useMemo(
    () => evaluateQualityGate(appTiles, qualityGate, summary, hasImpact),
    [appTiles, qualityGate, summary, hasImpact]
  )
  const appQualityGates = useMemo(
    () => appSectionQualityGates(appTiles, testProjectTiles),
    [appTiles, testProjectTiles]
  )

  const navigateToTab = useCallback(
    (key, { focus } = {}) => {
      const tab = MILESTONE_TABS.find((item) => item.key === key)
      if (!tab) {
        return
      }
      const pathname = tab.path ? `${milestoneBasePath}/${tab.path}` : milestoneBasePath
      navigate(
        { pathname, search: location.search },
        focus ? { state: { focus, focusNonce: Date.now() } } : undefined
      )
    },
    [location.search, milestoneBasePath, navigate]
  )

  const openSection = useCallback(
    (target) => {
      if (target?.focus) {
        navigate(
          { pathname: location.pathname, search: location.search },
          { state: { focus: target.focus, focusNonce: Date.now() } }
        )
        return
      }
      if (target?.tab) {
        navigateToTab(target.tab)
      }
    },
    [location.pathname, location.search, navigate, navigateToTab]
  )

  const handleAppSelect = useCallback(
    (appId) => {
      if (!appId) {
        return
      }
      setServiceFilter(null)
      setTestFilter(null)
      navigateToTab("applications", { focus: `app:${appId}` })
    },
    [navigateToTab]
  )

  const handleServiceFilterChange = useCallback(
    (next) => {
      setServiceFilter(next)
      setTestFilter(null)
      if (next) {
        navigateToTab("applications")
      }
    },
    [navigateToTab]
  )

  const handleTestFilterChange = useCallback(
    (next) => {
      setTestFilter(next)
      setServiceFilter(null)
      if (next) {
        navigateToTab("tests")
      }
    },
    [navigateToTab]
  )

  return (
    <div className="milestone-detail-layout">
      <MilestoneOverview
        mode="summary"
        groupId={groupId}
        version={displayVersion}
        trackName={track?.name ?? trackId}
        previousVersion={baseline?.version}
        apps={appTiles}
        testProjects={testProjects}
        coverageByTestType={milestone.coverageByTestType}
        milestoneCoverage={milestone.coverage}
        impact={milestone.impact}
        showChangeCoverage={hasImpact}
        baselineId={baseline?.id}
        baselineOptions={baselineOptions}
        onChangeBaseline={setBaselineId}
        qualityGate={qualityGate}
        onQualityGateChange={setQualityGate}
        qualityGateResult={qualityGateResult}
        onOpenSection={openSection}
      />
      <MilestoneOverview
        mode="details"
        groupId={groupId}
        version={displayVersion}
        trackName={track?.name ?? trackId}
        previousVersion={baseline?.version}
        apps={appTiles}
        testProjects={testProjects}
        testProjectRows={testProjectTiles}
        coverageByTestType={milestone.coverageByTestType}
        milestoneCoverage={milestone.coverage}
        impact={milestone.impact}
        showChangeCoverage={hasImpact}
        baselineId={baselineId}
        baselineOptions={baselineOptions}
        onChangeBaseline={setBaselineId}
        qualityGate={qualityGate}
        onQualityGateChange={setQualityGate}
        qualityGateResult={qualityGateResult}
        serviceFilter={serviceFilter}
        onServiceFilterChange={handleServiceFilterChange}
        appQualityGates={appQualityGates}
        testFilter={testFilter}
        onTestFilterChange={handleTestFilterChange}
        onAppSelect={handleAppSelect}
      />
      <Tabs
        className="build-detail-layout__tabs"
        activeKey={activeKey}
        items={MILESTONE_TABS.map(({ key, label }) => ({ key, label }))}
        onChange={navigateToTab}
      />
      <Outlet
        context={{
          groupId,
          trackId,
          milestone,
          track,
          displayVersion,
          baseline,
          baselineId,
          baselineOptions,
          hasImpact,
          appTiles,
          testProjectTiles,
          testProjects,
          qualityGate,
          setQualityGate,
          qualityGateResult,
          appQualityGates,
          serviceFilter,
          testFilter,
          onChangeBaseline: setBaselineId,
          onServiceFilterChange: handleServiceFilterChange,
          onTestFilterChange: handleTestFilterChange,
          onOpenSection: openSection,
          onAppSelect: handleAppSelect,
        }}
      />
    </div>
  )
}
