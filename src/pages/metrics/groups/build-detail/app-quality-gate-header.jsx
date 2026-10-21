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
import { useEffect, useRef, useState } from "react"
import { EditOutlined } from "@ant-design/icons"
import { Skeleton } from "antd"
import { GateTargetInput, GateTargetReadout, CoverageFigure } from "../release-tracks/quality-gate"
import { TestTypeOverlapChart } from "../release-tracks/test-type-overlap-chart"
import { BuildHeaderIdentity, BuildVersionControl } from "./build-info"
import { useSectionFocus } from "./use-section-focus"
import {
  evaluateAppCoverageGate,
  getAppQualityGate,
  saveAppQualityGate,
} from "../app-quality-gate-mock"
import "../release-tracks/release-tracks.css"

function sharePercent(covered, total) {
  if (!total) {
    return 100
  }
  return (covered / total) * 100
}

function formatPercent(value) {
  if (value == null || Number.isNaN(value)) {
    return "—"
  }
  return `${Math.round(value)}%`
}

function Metric({ label, value, target, onTargetChange, pass, editing, neutral, onActivate }) {
  const className = [
    "milestone-overview__metric",
    "milestone-overview__metric--gated",
    neutral ? "" : pass ? "milestone-overview__metric--pass" : "milestone-overview__metric--fail",
    onActivate && !editing ? "milestone-overview__metric--jump" : "",
  ]
    .filter(Boolean)
    .join(" ")
  const body = (
    <>
      <span className="milestone-overview__kicker">{label}</span>
      <span className="milestone-overview__figure">{value}</span>
      <div className="milestone-overview__target">
        {editing ? (
          <>
            <GateTargetReadout mode="min" value={null} suffix="" />
            <GateTargetInput value={target} onChange={onTargetChange} />
          </>
        ) : (
          <GateTargetReadout mode="min" value={target} />
        )}
      </div>
    </>
  )
  if (!onActivate || editing) {
    return <div className={className}>{body}</div>
  }
  return (
    <button type="button" className={className} onClick={onActivate}>
      {body}
    </button>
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
  neutral,
  onActivate,
  gated = true,
  asPercent = false,
  showCounts = true,
  splitCount = false,
  aside = null,
}) {
  const className = [
    "milestone-overview__detail",
    gated ? "milestone-overview__detail--gated" : "",
    onActivate ? "milestone-overview__detail--filter" : "",
    gated && !neutral ? (pass ? "milestone-overview__detail--pass" : "milestone-overview__detail--fail") : "",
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
    <div
      role="button"
      tabIndex={0}
      className={className}
      onClick={onActivate}
      onKeyDown={(event) => {
        if (event.target !== event.currentTarget) {
          return
        }
        if (event.key === "Enter" || event.key === " ") {
          event.preventDefault()
          onActivate()
        }
      }}
    >
      {body}
    </div>
  )
}

function buildEntityLabel(appId, buildVersion) {
  const version = buildVersion || "Build"
  if (!appId) {
    return version
  }
  if (version === appId || version.startsWith(`${appId}:`)) {
    return version
  }
  const embedded = version.indexOf(`:${appId}:`)
  if (embedded >= 0) {
    return version.slice(embedded + 1)
  }
  return `${appId}:${version}`
}

/** No test-type coverage API yet. Ids match the milestone overlap mock. */
const MOCK_COVERAGE_BY_TEST_TYPE = [
  { testTypeId: "auto", testTypeName: "Auto", probesCovered: 1, probesTotal: 1 },
  { testTypeId: "e2e", testTypeName: "E2E", probesCovered: 1, probesTotal: 1 },
  { testTypeId: "integration", testTypeName: "Integration", probesCovered: 1, probesTotal: 1 },
  { testTypeId: "unit", testTypeName: "Unit", probesCovered: 1, probesTotal: 1 },
  { testTypeId: "manual", testTypeName: "Manual", probesCovered: 1, probesTotal: 1 },
  { testTypeId: null, testTypeName: "Other", probesCovered: 1, probesTotal: 1 },
]

function GateStatus({ status }) {
  const label =
    status === "pass"
      ? "Passing"
      : status === "unset"
        ? "Not set"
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

function BaselineControl({ version, onChange, prompt = false }) {
  if (prompt) {
    return (
      <button type="button" className="milestone-overview__baseline-prompt" onClick={onChange}>
        <span>Select a baseline</span>
        <EditOutlined />
      </button>
    )
  }
  return (
    <button type="button" className="milestone-overview__baseline" onClick={onChange}>
      <span className="milestone-overview__vs-word">vs</span>
      <span>{version || "baseline"}</span>
      <EditOutlined />
    </button>
  )
}

/**
 * Build report header. Coverage figures are live. Targets belong to the app quality gate.
 *
 * @param {{
 *   appId: string,
 *   buildVersion?: string,
 *   groupId?: string,
 *   build?: object,
 *   codeCoverage?: number | null,
 *   methodCoverage?: number | null,
 *   codeChangeCoverage?: number | null,
 *   hasBaseline?: boolean,
 *   baselineBuild?: object,
 *   baselineVersion?: string,
 *   onChangeBaseline?: () => void,
 *   testRunCount?: number,
 *   passedTestRunCount?: number,
 *   failedTestRunCount?: number,
 *   impactedTests?: number,
 *   neverExecuted?: number,
 *   failed?: number,
 *   passed?: number,
 *   methodsCovered?: number,
 *   methodsTotal?: number,
 *   changes?: {
 *     newCovered?: number,
 *     newTotal?: number,
 *     modifiedCovered?: number,
 *     modifiedTotal?: number,
 *     deleted?: number,
 *   } | null,
 *   changeCoverage?: { probesCovered?: number, probesTotal?: number } | null,
 *   onOpenSection?: (target: { tab: string, focus: string, section?: string }) => void,
 *   coverage?: { probesCovered?: number, probesTotal?: number } | null,
 *   loading?: boolean,
 *   statsLoading?: boolean,
 * }} props
 */
export function AppQualityGateHeader({
  mode = "summary",
  gateRevision = 0,
  onGateApplied,
  groupId,
  appId,
  buildVersion,
  build,
  codeCoverage,
  methodCoverage,
  codeChangeCoverage,
  methodsCovered = 0,
  methodsTotal = 0,
  changes = null,
  changeCoverage = null,
  hasBaseline = false,
  baselineBuild,
  baselineVersion,
  onChangeBaseline,
  testRunCount,
  passedTestRunCount,
  failedTestRunCount,
  impactedTests = 0,
  neverExecuted = 0,
  failed = 0,
  passed = 0,
  onOpenSection,
  coverage = null,
  loading = false,
  statsLoading = false,
}) {
  const [editingGate, setEditingGate] = useState(null)
  const [draft, setDraft] = useState(null)
  const overallGateRef = useRef(null)
  const impactGateRef = useRef(null)
  useSectionFocus("overall-testing", overallGateRef, mode === "details")
  useSectionFocus("impact-testing", impactGateRef, mode === "details" && hasBaseline)
  const stored = getAppQualityGate(appId)
  void gateRevision
  const editing = Boolean(editingGate)
  const targets = editing && draft ? draft : stored.targets
  const previewGate = { set: editing ? true : stored.set, targets }
  const changeTotals = {
    newCovered: changes?.newCovered ?? 0,
    newTotal: changes?.newTotal ?? 0,
    modifiedCovered: changes?.modifiedCovered ?? 0,
    modifiedTotal: changes?.modifiedTotal ?? 0,
    deleted: changes?.deleted ?? 0,
  }
  const changeCovered = changeTotals.newCovered + changeTotals.modifiedCovered
  const changeTotal = changeTotals.newTotal + changeTotals.modifiedTotal
  const evaluation = evaluateAppCoverageGate(
    appId,
    {
      codeCoverage,
      methodCoverage,
      testsExecuted: testRunCount ?? 0,
      testsPassed: passedTestRunCount ?? Math.max(0, (testRunCount ?? 0) - (failedTestRunCount ?? 0)),
      codeChangeCoverage,
      changeMethodsCoverage: sharePercent(changeCovered, changeTotal),
      neverExecuted,
      impacted: impactedTests,
      passed,
    },
    { includeChange: hasBaseline, gate: previewGate }
  )
  const checkPass = (key) => evaluation.checks.find((check) => check.key === key)?.pass
  const sectionStatus = (keys) => {
    if (!previewGate.set) {
      return "unset"
    }
    const relevant = evaluation.checks.filter((check) => keys.includes(check.key))
    return relevant.length > 0 && relevant.every((check) => check.pass) ? "pass" : "fail"
  }
  const coverageStatus = sectionStatus(["codeCoverage", "methodCoverage", "testsPassed"])
  const impactStatus = sectionStatus(["codeChangeCoverage", "changeMethodsCoverage", "passed"])
  const editingCoverage = editingGate === "coverage"
  const editingImpact = editingGate === "impact"

  useEffect(() => {
    setEditingGate(null)
    setDraft(null)
  }, [appId])

  const setField = (field) => (value) => {
    setDraft((current) => ({ ...(current ?? stored.targets), [field]: value }))
  }

  const startEdit = (section) => {
    setDraft((current) => current ?? { ...stored.targets })
    setEditingGate(section)
  }

  const applyEdit = () => {
    if (draft) {
      saveAppQualityGate(appId, { set: true, targets: draft })
      onGateApplied?.()
    }
    setEditingGate(null)
    setDraft(null)
  }

  const cancelEdit = () => {
    setEditingGate(null)
    setDraft(null)
  }

  const openSection = (target) => {
    if (editing) {
      return
    }
    onOpenSection?.(target)
  }

  const impactChipStatus = hasBaseline ? impactStatus : "select-baseline"

  if (mode === "summary") {
    return (
      <div className="app-quality-gate-header app-quality-gate-header--summary">
        <header className="app-quality-gate-header__header">
          <div className="app-quality-gate-header__compare-row">
            <div className="app-quality-gate-header__build-widget">
              <BuildHeaderIdentity build={build} groupId={groupId} appId={appId} />
              <BuildVersionControl build={build} groupId={groupId} appId={appId} />
            </div>
            <span className="app-quality-gate-header__vs" aria-hidden="true">vs</span>
            {hasBaseline ? (
              <BuildHeaderIdentity
                build={baselineBuild}
                groupId={groupId}
                appId={appId}
                onChange={onChangeBaseline}
                showLiveness={false}
                compact
              />
            ) : (
              <button
                type="button"
                className="app-quality-gate-header__baseline-placeholder"
                onClick={onChangeBaseline}
              >
                <span>Select a baseline</span>
                <EditOutlined />
              </button>
            )}
          </div>
          <div className="app-quality-gate-header__chips">
            <button
              type="button"
              className={`app-qg-chip app-qg-chip--${coverageStatus}`}
              onClick={() => openSection({ tab: "quality-gates", focus: "overall-testing" })}
            >
              <span className="app-qg-chip__name">Overall Testing</span>
              <GateStatus status={coverageStatus} />
            </button>
            {hasBaseline ? (
              <div className={`app-qg-chip app-qg-chip--${impactChipStatus}`}>
                <span className="app-qg-chip__name">Impact Testing</span>
                <GateStatus status={impactChipStatus} />
              </div>
            ) : (
              <button
                type="button"
                className={`app-qg-chip app-qg-chip--${impactChipStatus}`}
                onClick={() => onChangeBaseline?.()}
              >
                <span className="app-qg-chip__name">Impact Testing</span>
                <GateStatus status={impactChipStatus} />
              </button>
            )}
          </div>
        </header>
      </div>
    )
  }

  return (
    <section
      className={[
        "milestone-overview",
        "milestone-overview--report",
        "app-quality-gate-header",
        editing ? "milestone-overview--editing" : "",
      ]
        .filter(Boolean)
        .join(" ")}
    >
      <div className="milestone-overview__columns milestone-overview__columns--split">
        <section
          ref={overallGateRef}
          className={`milestone-overview__section milestone-overview__section--${coverageStatus} build-section-target`}
        >
          <h3 className="milestone-overview__section-title">
            <span>Overall Testing</span>
            <span className="milestone-overview__section-status">
              <GateStatus status={coverageStatus} />
              <GateActions
                editing={editingCoverage}
                label="coverage"
                onEdit={() => startEdit("coverage")}
                onApply={applyEdit}
                onCancel={cancelEdit}
              />
            </span>
          </h3>
          <div className="milestone-overview__board">
            {loading ? (
              <Skeleton active title={{ width: 120 }} paragraph={{ rows: 1 }} />
            ) : (
              <>
                <Metric
                  label="Code"
                  value={formatPercent(codeCoverage)}
                  target={targets.codeCoverage}
                  onTargetChange={setField("codeCoverage")}
                  pass={checkPass("codeCoverage")}
                  editing={editingCoverage}
                  neutral={coverageStatus === "unset"}
                  onActivate={() => openSection({ tab: "code", focus: "treemap" })}
                />
                <Metric
                  label="Methods"
                  value={
                    <CoverageFigure
                      percent={methodCoverage}
                      covered={methodsCovered}
                      total={methodsTotal}
                    />
                  }
                  target={targets.methodCoverage}
                  onTargetChange={setField("methodCoverage")}
                  pass={checkPass("methodCoverage")}
                  editing={editingCoverage}
                  neutral={coverageStatus === "unset"}
                  onActivate={() => openSection({ tab: "code", focus: "packages" })}
                />
                <div className="milestone-overview__group">
                  <DetailGate
                    label="Passed tests"
                    value={passedTestRunCount ?? Math.max(0, (testRunCount ?? 0) - (failedTestRunCount ?? 0))}
                    total={testRunCount ?? 0}
                    splitCount
                    target={targets.minTestsPassedPercent}
                    onTargetChange={setField("minTestsPassedPercent")}
                    pass={checkPass("testsPassed")}
                    editing={editingCoverage}
                    neutral={coverageStatus === "unset" || statsLoading}
                    onActivate={
                      editingCoverage
                        ? undefined
                        : () => openSection({ tab: "tests", focus: "sessions" })
                    }
                    aside={
                      !statsLoading && (failedTestRunCount ?? 0) > 0 ? (
                        <span className="milestone-overview__failed-aside milestone-overview__failed-aside--static">
                          {failedTestRunCount.toLocaleString()} failed
                        </span>
                      ) : null
                    }
                  />
                </div>
              </>
            )}
          </div>
          <div className="milestone-overview__chart">
            <TestTypeOverlapChart
              coverageByTestType={MOCK_COVERAGE_BY_TEST_TYPE}
              milestoneCoverage={coverage}
            />
          </div>
        </section>
        {hasBaseline ? (
          <section
            ref={impactGateRef}
            className={`milestone-overview__section milestone-overview__section--${impactStatus} build-section-target`}
          >
            <h3 className="milestone-overview__section-title">
              <span className="milestone-overview__section-name">
                <span>Impact Testing</span>
                <span className="milestone-overview__compare">
                  <span className="milestone-overview__release-name">
                    {buildEntityLabel(appId, buildVersion)}
                  </span>
                  <BaselineControl
                    version={buildEntityLabel(appId, baselineVersion)}
                    onChange={onChangeBaseline}
                  />
                </span>
              </span>
              <span className="milestone-overview__section-status">
                <GateStatus status={impactStatus} />
                <GateActions
                  editing={editingImpact}
                  label="impact"
                  onEdit={() => startEdit("impact")}
                  onApply={applyEdit}
                  onCancel={cancelEdit}
                />
              </span>
            </h3>
            <div className="milestone-overview__board">
              <Metric
                label="Changed code"
                value={formatPercent(codeChangeCoverage)}
                target={targets.codeChangeCoverage}
                onTargetChange={setField("codeChangeCoverage")}
                pass={checkPass("codeChangeCoverage")}
                editing={editingImpact}
                neutral={impactStatus === "unset"}
                  onActivate={() =>
                    openSection({ tab: "changes", focus: "changes", section: "changes" })
                  }
              />
              <div className="milestone-overview__group">
                <DetailGate
                  label="Changed methods"
                  value={changeCovered}
                  total={changeTotal}
                  asPercent
                  showCounts={false}
                  target={targets.changeMethodsCoverage}
                  onTargetChange={setField("changeMethodsCoverage")}
                  pass={checkPass("changeMethodsCoverage")}
                  editing={editingImpact}
                  neutral={impactStatus === "unset"}
                  onActivate={
                    editingImpact
                      ? undefined
                      : () => openSection({ tab: "changes", focus: "changes", section: "changes" })
                  }
                  aside={
                    changeTotal - changeCovered > 0 ? (
                      <span className="milestone-overview__failed-aside milestone-overview__failed-aside--static">
                        {(changeTotal - changeCovered).toLocaleString()} missed
                      </span>
                    ) : null
                  }
                />
              </div>
              <div className="milestone-overview__group">
                <DetailGate
                  label="Passed impacted tests"
                  value={passed}
                  total={impactedTests}
                  splitCount
                  target={targets.minPassedPercent}
                  onTargetChange={setField("minPassedPercent")}
                  pass={checkPass("passed")}
                  editing={editingImpact}
                  neutral={impactStatus === "unset"}
                  onActivate={
                    editingImpact
                      ? undefined
                      : () =>
                          openSection({
                            tab: "impacted-tests",
                            focus: "impacted-tests",
                            section: "impacted-tests",
                          })
                  }
                  aside={
                    <>
                      {failed > 0 ? (
                        <button
                          type="button"
                          className="milestone-overview__failed-aside"
                          onClick={(event) => {
                            event.stopPropagation()
                            openSection({
                              tab: "impacted-tests",
                              focus: "impacted-tests",
                              section: "impacted-tests",
                            })
                          }}
                        >
                          {failed.toLocaleString()} failed
                        </button>
                      ) : null}
                      {neverExecuted > 0 ? (
                        <button
                          type="button"
                          className="milestone-overview__never-aside"
                          onClick={(event) => {
                            event.stopPropagation()
                            openSection({
                              tab: "impacted-tests",
                              focus: "impacted-tests",
                              section: "impacted-tests",
                            })
                          }}
                        >
                          {neverExecuted.toLocaleString()} missed
                        </button>
                      ) : null}
                    </>
                  }
                />
              </div>
            </div>
            <div className="milestone-overview__chart">
              <TestTypeOverlapChart
                title="Change coverage by test type"
                coverageByTestType={MOCK_COVERAGE_BY_TEST_TYPE}
                milestoneCoverage={changeCoverage}
              />
            </div>
          </section>
        ) : (
          <section
            className="milestone-overview__section milestone-overview__section--empty milestone-overview__section--empty-clickable"
            role="button"
            tabIndex={0}
            onClick={onChangeBaseline}
            onKeyDown={(event) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault()
                onChangeBaseline?.()
              }
            }}
          >
            <h3 className="milestone-overview__section-title">
              <span>Impact Testing</span>
            </h3>
            <div className="milestone-overview__baseline-prompt">
              <span>Select a baseline</span>
              <EditOutlined />
            </div>
          </section>
        )}
      </div>
    </section>
  )
}
