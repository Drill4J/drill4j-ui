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
import { useMemo, useRef, useState } from "react"
import { Dropdown, Tabs, Typography } from "antd"
import { EditOutlined } from "@ant-design/icons"
import { CoverageTreemapCanvas } from "../../../../components/charts/treemap-canvas"
import { TREEMAP_NODE_TYPE } from "../../../../components/charts/treemap-canvas/node-scope"
import { TitleHelpTooltip } from "../../../../components/metrics/title-help-tooltip"
import { formatCoveragePercent } from "../../../../modules/metrics/coverage-segments"
import { useSectionFocus } from "../build-detail/use-section-focus"
import { AppReportTooltipCard } from "./apps-report-table"
import {
  CoverageFigure,
  GateTargetInput,
  GateTargetReadout,
  changeCoverageRatio,
  evaluateQualityGate,
} from "./quality-gate"
import { TestTypeOverlapChart } from "./test-type-overlap-chart"

const { Text } = Typography

function ratio(covered, total) {
  if (!total) {
    return 0
  }
  return covered / total
}

/**
 * Flat treemap roots: one leaf per app. Layout size is skewed for readable
 * variation; coverage color still uses the real covered/total ratio.
 */
function appsToCoverageTreemapRoots(apps, getCoverage) {
  const withCoverage = apps
    .map((app) => {
      const { probesCount, coveredProbes } = getCoverage(app)
      return { app, probesCount, coveredProbes }
    })
    .filter((item) => item.probesCount > 0)

  const ranked = [...withCoverage].sort((a, b) => b.probesCount - a.probesCount)
  const totalRaw = ranked.reduce((sum, item) => sum + item.probesCount, 0) || 1

  return ranked.map((item, index) => {
    const rankWeight = 1 / (index + 1) ** 1.35
    const probesCount = Math.max(1, Math.round(totalRaw * rankWeight))
    const ratioValue = item.coveredProbes / item.probesCount
    return {
      name: item.app.appId,
      full_name: item.app.appId,
      type: TREEMAP_NODE_TYPE.PACKAGE,
      package_name: item.app.appId,
      probes_count: probesCount,
      covered_probes: Math.round(probesCount * ratioValue),
      children: [],
      app: item.app,
    }
  })
}

function overallCoverageReading(app) {
  const probesCount = app.coverage?.probesTotal ?? 0
  const coveredProbes = app.coverage?.probesCovered ?? 0
  return { probesCount, coveredProbes }
}

function changeCoverageReading(app) {
  const covered = app.changeCoverage?.probesCovered ?? 0
  const other = app.changeCoverage?.probesOther ?? 0
  const gaps = app.changeCoverage?.probesGaps ?? 0
  const probesCount = covered + other + gaps
  const coveredProbes = Math.round(probesCount * changeCoverageRatio(app.changeCoverage))
  return { probesCount, coveredProbes }
}

function AppsCoverageTreemap({
  apps,
  coverageMode = "overall",
  testProjects,
  showChangeCoverage,
  qualityGate,
  caption,
  onAppSelect,
}) {
  const roots = useMemo(
    () =>
      appsToCoverageTreemapRoots(
        apps,
        coverageMode === "change" ? changeCoverageReading : overallCoverageReading
      ),
    [apps, coverageMode]
  )
  if (!roots.length) {
    return null
  }
  return (
    <div className="milestone-overview__treemap">
      {caption ? (
        <Text type="secondary" className="milestone-overview__treemap-caption">
          {caption}
        </Text>
      ) : null}
      <CoverageTreemapCanvas
        roots={roots}
        rootsLoading={false}
        forceMaxDepth={1}
        showMaxDepth={false}
        showHighlightThreshold={false}
        onPackageNavigate={onAppSelect}
        renderTooltip={(node) =>
          node.app ? (
            <AppReportTooltipCard
              app={node.app}
              testProjects={testProjects}
              showChangeCoverage={showChangeCoverage}
              qualityGate={qualityGate}
            />
          ) : null
        }
      />
    </div>
  )
}

function GateVizTabs({
  chartLabel = "Coverage by test type",
  showChart = false,
  chart = null,
  showTreemap = false,
  treemap = null,
}) {
  const [activeKey, setActiveKey] = useState(showChart ? "byType" : "treemap")

  if (!showChart && !showTreemap) {
    return null
  }

  if (!showChart || !showTreemap) {
    return (
      <div className="milestone-overview__viz">
        {showChart ? <div className="milestone-overview__chart">{chart}</div> : null}
        {showTreemap ? treemap : null}
      </div>
    )
  }

  const key = activeKey === "treemap" ? "treemap" : "byType"

  return (
    <div className="milestone-overview__viz">
      <Tabs
        className="milestone-overview__viz-tabs"
        size="small"
        activeKey={key}
        onChange={setActiveKey}
        items={[
          {
            key: "byType",
            label: chartLabel,
            children: <div className="milestone-overview__chart">{chart}</div>,
          },
          {
            key: "treemap",
            label: "Coverage by app size",
            children: treemap,
          },
        ]}
      />
    </div>
  )
}

export function aggregateMilestone(apps = [], testProjects = []) {
  const coverage = apps.reduce(
    (acc, app) => {
      acc.covered += app.coverage?.probesCovered ?? 0
      acc.total += app.coverage?.probesTotal ?? 0
      return acc
    },
    { covered: 0, total: 0 }
  )
  const change = apps.reduce(
    (acc, app) => {
      const covered = app.changeCoverage?.probesCovered ?? 0
      const other = app.changeCoverage?.probesOther ?? 0
      const gaps = app.changeCoverage?.probesGaps ?? 0
      acc.covered += covered + other
      acc.total += covered + other + gaps
      return acc
    },
    { covered: 0, total: 0 }
  )
  const tests = testProjects.reduce(
    (acc, project) => {
      acc.impacted += project.impacted ?? 0
      acc.neverExecuted += project.neverExecuted ?? 0
      acc.passed += project.passed ?? 0
      acc.failed += project.failed ?? 0
      acc.testsExecuted += project.testsExecuted ?? 0
      acc.testsPassed += project.testsPassed ?? 0
      acc.testsFailed += project.testsFailed ?? 0
      return acc
    },
    {
      impacted: 0,
      neverExecuted: 0,
      passed: 0,
      failed: 0,
      testsExecuted: 0,
      testsPassed: 0,
      testsFailed: 0,
    }
  )
  return {
    coverageRatio: ratio(coverage.covered, coverage.total),
    changeRatio: ratio(change.covered, change.total),
    changeCovered: change.covered,
    changeTotal: change.total,
    appCount: apps.length,
    tests,
  }
}

function sharePercent(covered, total) {
  if (!total) {
    return 100
  }
  return (covered / total) * 100
}

/** Covered counts are mocked; the milestone impact object only stores totals. */
function changeMethodStats(impact) {
  const added = impact?.newMethods ?? 0
  const modified = impact?.modifiedMethods ?? 0
  const deleted = impact?.deletedMethods ?? 0
  const addedCovered = Math.round(added * 0.52)
  const modifiedCovered = Math.round(modified * 0.45)
  return {
    covered: addedCovered + modifiedCovered,
    total: added + modified,
    addedCovered,
    added,
    modifiedCovered,
    modified,
    deleted,
  }
}

export function buildGateSummary(apps = [], testProjects = [], milestoneCoverage, impact) {
  const summary = aggregateMilestone(apps, testProjects)
  const methodsCovered = milestoneCoverage?.methodsCovered ?? 0
  const methodsTotal = milestoneCoverage?.methodsTotal ?? 0
  const changes = changeMethodStats(impact)
  return {
    ...summary,
    methodsCovered,
    methodsTotal,
    changes,
    methodPercent: sharePercent(methodsCovered, methodsTotal),
    changeMethodsPercent: sharePercent(changes.covered, changes.total),
  }
}

function groupBaselineOptions(options = []) {
  const groups = []
  const byGroup = new Map()
  options.forEach((option) => {
    const name = option.group || "Other"
    if (!byGroup.has(name)) {
      const children = []
      byGroup.set(name, children)
      groups.push({ type: "group", label: name, children })
    }
    byGroup.get(name).push({ key: option.key, label: option.label })
  })
  return groups.filter((group) => group.children.length > 0)
}

function MetricGate({
  label,
  value,
  target,
  onTargetChange,
  pass,
  editing,
  targetSuffix = "%",
  targetMax = 100,
  secondary = false,
}) {
  return (
    <div
      className={[
        "milestone-overview__metric",
        "milestone-overview__metric--gated",
        pass ? "milestone-overview__metric--pass" : "milestone-overview__metric--fail",
      ].join(" ")}
    >
      <span className="milestone-overview__kicker">{label}</span>
      <span
        className={`milestone-overview__figure ${
          secondary ? "milestone-overview__figure--secondary" : ""
        }`}
      >
        {value}
      </span>
      <div className="milestone-overview__target">
        {editing ? (
          <>
            <GateTargetReadout mode="min" value={null} suffix="" />
            <GateTargetInput
              value={target}
              onChange={onTargetChange}
              suffix={targetSuffix}
              max={targetMax}
              width={targetSuffix === "%" ? 72 : 60}
            />
          </>
        ) : (
          <GateTargetReadout mode="min" value={target} suffix={targetSuffix} />
        )}
      </div>
    </div>
  )
}

function DetailGate({
  label,
  value,
  total,
  target,
  onTargetChange,
  pass,
  editing,
  gated = true,
  asPercent = false,
  showCounts = true,
  splitCount = false,
  aside = null,
  active = false,
  onActivate,
}) {
  const className = [
    "milestone-overview__detail",
    gated ? "milestone-overview__detail--gated" : "",
    onActivate ? "milestone-overview__detail--filter" : "",
    gated ? (pass ? "milestone-overview__detail--pass" : "milestone-overview__detail--fail") : "",
    active ? "milestone-overview__detail--active" : "",
  ]
    .filter(Boolean)
    .join(" ")

  const body = (
    <>
      <span className="milestone-overview__detail-label">{label}</span>
      {splitCount ? (
        <span className="milestone-overview__count">
          <span className="milestone-overview__count-main">
            <span className="milestone-overview__detail-value milestone-overview__detail-value--figure">
              {value.toLocaleString()}
            </span>
            {total != null ? (
              <span className="milestone-overview__count-total">/{total.toLocaleString()}</span>
            ) : null}
          </span>
          {aside ? <span className="milestone-overview__count-aside">{aside}</span> : null}
        </span>
      ) : (
      <span
        className={`milestone-overview__detail-value ${
          asPercent && !showCounts ? "milestone-overview__detail-value--figure" : ""
        }`}
      >
        {asPercent ? (
          <>
            <CoverageFigure
              percent={total ? (value / total) * 100 : 100}
              covered={showCounts ? value : undefined}
              total={showCounts ? total : undefined}
            />
            {aside}
          </>
        ) : (
          <>
            {value.toLocaleString()}
            {total != null ? (
              <span className="milestone-overview__figure-of">/{total.toLocaleString()}</span>
            ) : null}
            {aside}
          </>
        )}
      </span>
      )}
      {gated ? (
        <div className="milestone-overview__target milestone-overview__target--detail">
          {editing ? (
            <>
              <GateTargetReadout mode="min" value={null} suffix="" />
              <GateTargetInput value={target} onChange={onTargetChange} suffix="%" max={100} width={72} />
            </>
          ) : (
            <GateTargetReadout mode="min" value={target} suffix="%" />
          )}
        </div>
      ) : null}
    </>
  )

  if (!onActivate) {
    return <div className={className}>{body}</div>
  }

  return (
    <button type="button" className={className} onClick={onActivate} aria-pressed={active}>
      {body}
    </button>
  )
}

function GateActions({ editing, label, onEdit, onApply, onCancel }) {
  if (editing) {
    return (
      <span className="milestone-overview__edit-actions">
        <button
          type="button"
          className="milestone-overview__edit milestone-overview__edit--cancel"
          onClick={onCancel}
        >
          Cancel
        </button>
        <button
          type="button"
          className="milestone-overview__edit milestone-overview__edit--apply"
          onClick={onApply}
        >
          Apply
        </button>
      </span>
    )
  }
  return (
    <button
      type="button"
      className="milestone-overview__edit"
      aria-label={`Edit ${label} quality gate`}
      onClick={onEdit}
    >
      <EditOutlined />
      <span>Edit</span>
    </button>
  )
}

function BaselineSelect({ version, baselineId, items, onChange, prompt = false }) {
  const label = version || "Select a baseline"
  const control = (
    <button
      type="button"
      className={
        prompt
          ? "milestone-overview__baseline-prompt"
          : "milestone-overview__baseline"
      }
    >
      {prompt ? null : <span className="milestone-overview__vs-word">vs</span>}
      <span>{label}</span>
      <EditOutlined />
    </button>
  )
  if (!items.length) {
    return version ? <span>{version}</span> : null
  }
  return (
    <Dropdown
      trigger={["click"]}
      menu={{
        selectable: true,
        selectedKeys: baselineId ? [baselineId] : [],
        items,
        onClick: ({ key }) => onChange?.(key),
      }}
    >
      {control}
    </Dropdown>
  )
}

function GateStatus({ status }) {
  const label =
    status === "pass"
      ? "Passing"
      : status === "select-baseline"
        ? "Select baseline"
        : "Failing"
  return (
    <span className={`milestone-overview__gate-badge milestone-overview__gate-badge--${status}`}>
      <i className="milestone-overview__gate-dot" aria-hidden="true" />
      {label}
    </span>
  )
}

function AppQualityGatesMetric({ passing, unset, total, active, onActivate, help }) {
  const allPass = total > 0 && passing === total
  const className = [
    "milestone-overview__metric",
    "milestone-overview__metric--gated",
    "milestone-overview__metric--app",
    allPass ? "milestone-overview__metric--pass" : "milestone-overview__metric--fail",
    active ? "milestone-overview__metric--active" : "",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <button type="button" className={className} onClick={onActivate} aria-pressed={active}>
      <span className="milestone-overview__kicker milestone-overview__kicker--with-help">
        App&apos;s quality gates
        <span
          onClick={(event) => event.stopPropagation()}
          onKeyDown={(event) => event.stopPropagation()}
        >
          <TitleHelpTooltip
            title={help}
            ariaLabel="About app quality gates"
          />
        </span>
      </span>
      <span className="milestone-overview__figure milestone-overview__figure--app">
        {passing}
        <span className="milestone-overview__figure-of">/{total}</span>
      </span>
      {unset > 0 ? (
        <span className="milestone-overview__app-qg-note">
          {unset}/{total} not set
        </span>
      ) : null}
    </button>
  )
}

/**
 * @param {{
 *   mode?: "summary" | "details",
 *   groupId: string,
 *   version: string,
 *   trackName?: string,
 *   previousVersion?: string,
 *   apps: object[],
 *   testProjects?: object[],
 *   testProjectRows?: object[],
 *   coverageByTestType?: object[],
 *   milestoneCoverage?: object,
 *   impact?: object,
 *   showChangeCoverage?: boolean,
 *   baselineId?: string,
 *   baselineOptions?: object[],
 *   onChangeBaseline?: (milestoneId: string) => void,
 *   qualityGate?: object,
 *   onQualityGateChange?: (next: object) => void,
 *   qualityGateResult?: object,
 *   serviceFilter?: "coverage" | "change" | "appGateOverall" | "appGateImpact" | null,
 *   onServiceFilterChange?: (next: "coverage" | "change" | "appGateOverall" | "appGateImpact" | null) => void,
 *   appQualityGates?: {
 *     overall: { passing: number, unset: number, total: number },
 *     impact: { passing: number, unset: number, total: number },
 *   },
 *   testFilter?: "neverExecuted" | "failed" | null,
 *   onTestFilterChange?: (next: "neverExecuted" | "failed" | null) => void,
 *   onOpenSection?: (target: { tab?: string, focus?: string }) => void,
 *   onAppSelect?: (appId: string) => void,
 * }} props
 */
export function MilestoneOverview({
  mode = "details",
  version,
  previousVersion,
  apps,
  testProjects = [],
  testProjectRows = [],
  coverageByTestType = [],
  milestoneCoverage,
  impact,
  showChangeCoverage = false,
  baselineId,
  baselineOptions = [],
  onChangeBaseline,
  qualityGate,
  onQualityGateChange,
  qualityGateResult,
  serviceFilter = null,
  onServiceFilterChange,
  appQualityGates = {
    overall: { passing: 0, unset: 0, total: 0 },
    impact: { passing: 0, unset: 0, total: 0 },
  },
  testFilter = null,
  onTestFilterChange,
  onOpenSection,
  onAppSelect,
}) {
  const [editingGate, setEditingGate] = useState(null)
  const [draftGate, setDraftGate] = useState(null)
  const overallGateRef = useRef(null)
  const impactGateRef = useRef(null)
  useSectionFocus("overall-testing", overallGateRef, mode === "details")
  useSectionFocus("impact-testing", impactGateRef, mode === "details" && showChangeCoverage)
  const summary = buildGateSummary(apps, testProjects, milestoneCoverage, impact)
  const { changes } = summary
  const baselineMenuItems = groupBaselineOptions(baselineOptions)
  const activeGate = editingGate && draftGate ? draftGate : qualityGate
  const setField = (field) => (value) => {
    if (editingGate) {
      setDraftGate((prev) => ({ ...(prev ?? qualityGate), [field]: value }))
      return
    }
    onQualityGateChange?.({ ...qualityGate, [field]: value })
  }
  const displayResult = useMemo(() => {
    if (editingGate && draftGate) {
      return evaluateQualityGate(apps, draftGate, summary, showChangeCoverage)
    }
    return qualityGateResult
  }, [editingGate, draftGate, apps, summary, showChangeCoverage, qualityGateResult])
  const gateReady = Boolean(qualityGate && qualityGateResult && onQualityGateChange)
  const coverageStatus = displayResult?.coverage ?? "fail"
  const impactStatus = displayResult?.impact ?? "fail"
  const impactChipStatus = showChangeCoverage ? impactStatus : "select-baseline"
  const editingCoverage = editingGate === "coverage"
  const editingImpact = editingGate === "impact"
  const showImpact = showChangeCoverage

  const startEdit = (section) => {
    setDraftGate((current) => current ?? { ...qualityGate })
    setEditingGate(section)
  }
  const applyEdit = () => {
    if (draftGate) {
      onQualityGateChange?.(draftGate)
    }
    setEditingGate(null)
    setDraftGate(null)
  }
  const cancelEdit = () => {
    setEditingGate(null)
    setDraftGate(null)
  }

  const openSection = (target) => {
    onOpenSection?.(target)
  }

  if (mode === "summary") {
    return (
      <div className="app-quality-gate-header app-quality-gate-header--summary">
        <header className="app-quality-gate-header__header">
          <div className="app-quality-gate-header__identity">
            <div className="milestone-overview__title-block">
              <span className="milestone-overview__report-label">Milestone Quality Report</span>
              <h2 className="milestone-overview__title">{version}</h2>
            </div>
          </div>
          <div className="app-quality-gate-header__chips">
            <button
              type="button"
              className={`app-qg-chip app-qg-chip--${coverageStatus}`}
              onClick={() => openSection({ focus: "overall-testing" })}
            >
              <span className="app-qg-chip__name">Overall Testing</span>
              <GateStatus status={coverageStatus} />
            </button>
            <button
              type="button"
              className={`app-qg-chip app-qg-chip--${impactChipStatus}`}
              onClick={() =>
                openSection({
                  focus: showChangeCoverage ? "impact-testing" : undefined,
                })
              }
            >
              <span className="app-qg-chip__name">Impact Testing</span>
              <GateStatus status={impactChipStatus} />
            </button>
          </div>
        </header>
      </div>
    )
  }

  return (
    <section className={["milestone-overview", "milestone-overview--report", editingGate ? "milestone-overview--editing" : ""].filter(Boolean).join(" ")}>
      <div
        className="milestone-overview__columns milestone-overview__columns--split"
      >
      <section
        ref={overallGateRef}
        className={`milestone-overview__section milestone-overview__section--${coverageStatus} build-section-target`}
      >
        <h3 className="milestone-overview__section-title">
          <span>Overall Testing</span>
          <span className="milestone-overview__section-status">
            <GateStatus status={coverageStatus} />
            {gateReady ? (
              <GateActions
                editing={editingCoverage}
                label="coverage"
                onEdit={() => startEdit("coverage")}
                onApply={applyEdit}
                onCancel={cancelEdit}
              />
            ) : null}
          </span>
        </h3>
        <div className="milestone-overview__board">
          {gateReady ? (
            <MetricGate
              label="Code"
              value={formatCoveragePercent(summary.coverageRatio)}
              target={activeGate.totalCoverage}
              onTargetChange={setField("totalCoverage")}
              pass={displayResult.totalCoveragePass}
              editing={editingCoverage}
            />
          ) : (
            <div className="milestone-overview__metric">
              <span className="milestone-overview__kicker">Code</span>
              <span className="milestone-overview__figure">
                {formatCoveragePercent(summary.coverageRatio)}
              </span>
            </div>
          )}
          {gateReady ? (
            <MetricGate
              label="Methods"
              value={formatCoveragePercent(summary.methodPercent / 100)}
              target={activeGate.methodCoverage}
              onTargetChange={setField("methodCoverage")}
              pass={displayResult.methodCoveragePass}
              editing={editingCoverage}
            />
          ) : (
            <div className="milestone-overview__metric">
              <span className="milestone-overview__kicker">Methods</span>
              <span className="milestone-overview__figure">
                {formatCoveragePercent(summary.methodPercent / 100)}
              </span>
            </div>
          )}
          {gateReady ? (
            <div className="milestone-overview__group">
              <DetailGate
                label="Passed tests"
                value={summary.tests.testsPassed}
                total={summary.tests.testsExecuted}
                target={activeGate.minTestsPassedPercent}
                onTargetChange={setField("minTestsPassedPercent")}
                pass={displayResult.testsPassedPass}
                editing={editingCoverage}
                splitCount
                aside={summary.tests.testsFailed > 0 ? (
                  <button
                    type="button"
                    className={[
                      "milestone-overview__failed-aside",
                      testFilter === "testsFailed" ? "milestone-overview__failed-aside--active" : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    onClick={(event) => {
                      event.stopPropagation()
                      onTestFilterChange?.(testFilter === "testsFailed" ? null : "testsFailed")
                    }}
                  >
                    {summary.tests.testsFailed.toLocaleString()} failed
                  </button>
                ) : null}
              />
            </div>
          ) : null}
          {gateReady ? (
            <AppQualityGatesMetric
              passing={appQualityGates.overall.passing}
              unset={appQualityGates.overall.unset}
              total={appQualityGates.overall.total}
              active={serviceFilter === "appGateOverall"}
              help="How many apps pass the overall-testing checks on their own quality gate. Those gates do not use the release track targets."
              onActivate={() =>
                onServiceFilterChange?.(
                  serviceFilter === "appGateOverall" ? null : "appGateOverall"
                )
              }
            />
          ) : null}
        </div>
        <GateVizTabs
          chartLabel="Coverage by test type"
          showChart={coverageByTestType.length > 0}
          chart={
            <TestTypeOverlapChart
              coverageByTestType={coverageByTestType}
              milestoneCoverage={milestoneCoverage}
              title=""
            />
          }
          showTreemap={apps.length > 0}
          treemap={
            <AppsCoverageTreemap
              apps={apps}
              coverageMode="overall"
              testProjects={testProjectRows}
              showChangeCoverage={showImpact}
              qualityGate={activeGate}
              caption="Tile size reflects application codebase size. Color represents coverage"
              onAppSelect={onAppSelect}
            />
          }
        />
      </section>

      {showImpact ? (
        <section
          ref={impactGateRef}
          className={`milestone-overview__section milestone-overview__section--${impactStatus} build-section-target`}
        >
          <h3 className="milestone-overview__section-title">
            <span className="milestone-overview__section-name">
              <span>Impact Testing</span>
              <span className="milestone-overview__compare">
                <span className="milestone-overview__release-name">{version}</span>
                <BaselineSelect
                  version={previousVersion}
                  baselineId={baselineId}
                  items={baselineMenuItems}
                  onChange={onChangeBaseline}
                />
              </span>
            </span>
            <span className="milestone-overview__section-status">
              <GateStatus status={impactStatus} />
              {gateReady ? (
                <GateActions
                  editing={editingImpact}
                  label="impact"
                  onEdit={() => startEdit("impact")}
                  onApply={applyEdit}
                  onCancel={cancelEdit}
                />
              ) : null}
            </span>
          </h3>
          <div className="milestone-overview__board">
            {gateReady ? (
              <MetricGate
                label="Changed code"
                value={formatCoveragePercent(summary.changeRatio)}
                target={activeGate.changeCoverage}
                onTargetChange={setField("changeCoverage")}
                pass={displayResult.changeCoveragePass}
                editing={editingImpact}
              />
            ) : null}
            <div className="milestone-overview__group">
              <DetailGate
                label="Changed methods"
                value={changes.covered}
                total={changes.total}
                asPercent
                showCounts={false}
                target={activeGate?.changeMethodsCoverage}
                onTargetChange={setField("changeMethodsCoverage")}
                pass={displayResult?.changeMethodsPass}
                editing={editingImpact}
                gated={gateReady}
                aside={
                  changes.total - changes.covered > 0 ? (
                    <span className="milestone-overview__failed-aside milestone-overview__failed-aside--static">
                      {(changes.total - changes.covered).toLocaleString()} missed
                    </span>
                  ) : null
                }
              />
            </div>
            <div className="milestone-overview__group">
              <DetailGate
                label="Passed impacted tests"
                value={summary.tests.passed}
                total={summary.tests.impacted}
                target={activeGate?.minPassedPercent}
                onTargetChange={setField("minPassedPercent")}
                pass={displayResult?.passedPass}
                editing={editingImpact}
                gated={gateReady}
                splitCount
                aside={
                  <>
                    {summary.tests.failed > 0 ? (
                      <button
                        type="button"
                        className={[
                          "milestone-overview__failed-aside",
                          testFilter === "failed" ? "milestone-overview__failed-aside--active" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={(event) => {
                          event.stopPropagation()
                          onTestFilterChange?.(testFilter === "failed" ? null : "failed")
                        }}
                      >
                        {summary.tests.failed.toLocaleString()} failed
                      </button>
                    ) : null}
                    {summary.tests.neverExecuted > 0 ? (
                      <button
                        type="button"
                        className={[
                          "milestone-overview__never-aside",
                          testFilter === "neverExecuted" ? "milestone-overview__never-aside--active" : "",
                        ]
                          .filter(Boolean)
                          .join(" ")}
                        onClick={(event) => {
                          event.stopPropagation()
                          onTestFilterChange?.(
                            testFilter === "neverExecuted" ? null : "neverExecuted"
                          )
                        }}
                      >
                        {summary.tests.neverExecuted.toLocaleString()} missed
                      </button>
                    ) : null}
                  </>
                }
              />
            </div>
            {gateReady ? (
              <AppQualityGatesMetric
                passing={appQualityGates.impact.passing}
                unset={appQualityGates.impact.unset}
                total={appQualityGates.impact.total}
                active={serviceFilter === "appGateImpact"}
                help="How many apps pass the impact-testing checks on their own quality gate. Those gates do not use the release track targets."
                onActivate={() =>
                  onServiceFilterChange?.(
                    serviceFilter === "appGateImpact" ? null : "appGateImpact"
                  )
                }
              />
            ) : null}
          </div>
          <GateVizTabs
            chartLabel="Coverage by test type"
            showChart={coverageByTestType.length > 0}
            chart={
              <TestTypeOverlapChart
                title=""
                coverageByTestType={coverageByTestType}
                milestoneCoverage={{
                  probesCovered: summary.changeCovered,
                  probesTotal: summary.changeTotal,
                }}
              />
            }
            showTreemap={apps.length > 0}
            treemap={
              <AppsCoverageTreemap
                apps={apps}
                coverageMode="change"
                testProjects={testProjectRows}
                showChangeCoverage
                qualityGate={activeGate}
                caption="Tile size reflects changed code volume. Color represents change coverage"
                onAppSelect={onAppSelect}
              />
            }
          />
        </section>
      ) : (
        <section className="milestone-overview__section milestone-overview__section--empty">
          <h3 className="milestone-overview__section-title">
            <span>Impact Testing</span>
          </h3>
          <BaselineSelect
            prompt
            version="Select a baseline"
            baselineId={baselineId}
            items={baselineMenuItems}
            onChange={onChangeBaseline}
          />
        </section>
      )}
      </div>
    </section>
  )
}
