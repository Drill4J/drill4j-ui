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
import { Table } from "antd"
import { Link, useLocation } from "react-router-dom"
import { TableColumnSortHeader } from "../../../../components/metrics/table-column-sort-header"
import { formatCoveragePercent } from "../../../../modules/metrics/coverage-segments"
import { evaluateAppCoverageGate, getAppQualityGate } from "../app-quality-gate-mock"
import { changeCoverageRatio, coverageRatio } from "./quality-gate"

const APP_FOCUS_PREFIX = "app:"

function useAppRowFocus(apps) {
  const location = useLocation()
  const focus = location.state?.focus
  const focusNonce = location.state?.focusNonce

  useEffect(() => {
    if (typeof focus !== "string" || !focus.startsWith(APP_FOCUS_PREFIX)) {
      return undefined
    }
    const appId = focus.slice(APP_FOCUS_PREFIX.length)
    if (!appId) {
      return undefined
    }

    let highlightTimer
    let pollTimer
    let cancelled = false

    const tryFocus = () => {
      if (cancelled) {
        return
      }
      const row = document.querySelector(
        `.release-tracks-apps-table tr[data-row-key="${CSS.escape(appId)}"]`
      )
      if (!row) {
        pollTimer = window.setTimeout(tryFocus, 80)
        return
      }
      row.scrollIntoView({ behavior: "smooth", block: "center" })
      row.classList.remove("build-section-highlight")
      void row.offsetWidth
      row.classList.add("build-section-highlight")
      highlightTimer = window.setTimeout(() => {
        row.classList.remove("build-section-highlight")
      }, 2200)
    }

    tryFocus()
    return () => {
      cancelled = true
      window.clearTimeout(pollTimer)
      window.clearTimeout(highlightTimer)
      document
        .querySelector(`.release-tracks-apps-table tr[data-row-key="${CSS.escape(appId)}"]`)
        ?.classList.remove("build-section-highlight")
    }
  }, [apps, focus, focusNonce])
}

function numericSortOptions(sortBy, label) {
  return [
    {
      key: `${sortBy}-desc`,
      label: `${label} (high→low)`,
      sortBy,
      sortOrder: "DESC",
    },
    {
      key: `${sortBy}-asc`,
      label: `${label} (low→high)`,
      sortBy,
      sortOrder: "ASC",
    },
  ]
}

const CODE_SORT_OPTIONS = numericSortOptions("code", "Code")
const METHODS_SORT_OPTIONS = numericSortOptions("methods", "Methods")
const TESTS_SORT_OPTIONS = [
  ...numericSortOptions("testsTotal", "Total"),
  ...numericSortOptions("testsPassed", "Passed"),
  ...numericSortOptions("testsFailed", "Failed"),
]
const CHANGED_CODE_SORT_OPTIONS = numericSortOptions("changedCode", "Changed code")
const CHANGED_METHODS_SORT_OPTIONS = [
  ...numericSortOptions("changedMethods", "Coverage"),
  ...numericSortOptions("changedMethodsMissed", "Missed"),
]
const IMPACTED_TESTS_SORT_OPTIONS = [
  ...numericSortOptions("impactedTotal", "Total"),
  ...numericSortOptions("impactedPassed", "Passed"),
  ...numericSortOptions("impactedMissed", "Missed"),
  ...numericSortOptions("impactedFailed", "Failed"),
]

function buildVersionLabel(buildId) {
  if (!buildId) {
    return undefined
  }
  const parts = String(buildId).split(":")
  return parts[parts.length - 1] || buildId
}

function hashApp(appId) {
  let hash = 0
  const text = String(appId || "")
  for (let index = 0; index < text.length; index += 1) {
    hash = (hash * 33 + text.charCodeAt(index)) >>> 0
  }
  return hash
}

function emptyAppStats() {
  return {
    impacted: 0,
    failed: 0,
    neverExecuted: 0,
    passed: 0,
    testsExecuted: 0,
    testsPassed: 0,
    testsFailed: 0,
  }
}

function statsByApp(testProjects) {
  const totals = {}
  testProjects.forEach((project) => {
    ;(project.apps ?? []).forEach((row) => {
      const current = totals[row.appId] ?? emptyAppStats()
      current.impacted += row.impacted ?? 0
      current.failed += row.failed ?? 0
      current.neverExecuted += row.neverExecuted ?? 0
      current.passed += row.passed ?? 0
      current.testsExecuted += row.testsExecuted ?? 0
      current.testsPassed += row.testsPassed ?? 0
      current.testsFailed += row.testsFailed ?? 0
      totals[row.appId] = current
    })
  })
  return totals
}

function methodReading(app) {
  const probesTotal = app.coverage?.probesTotal ?? 0
  const total = probesTotal > 0 ? Math.max(40, Math.round(probesTotal / 7)) : 0
  const code = coverageRatio(app.coverage)
  const ratio = Math.min(0.97, Math.max(0.42, code + ((hashApp(app.appId) % 17) - 8) / 100))
  const covered = Math.round(total * ratio)
  return { covered, total, percent: total > 0 ? (covered / total) * 100 : 0 }
}

function changeMethodReading(app) {
  const change = app.changeCoverage
  const probeTotal =
    (change?.probesCovered ?? 0) + (change?.probesOther ?? 0) + (change?.probesGaps ?? 0)
  const total = probeTotal > 0 ? Math.max(12, Math.round(probeTotal / 4)) : 0
  const covered = Math.round(total * Math.min(0.96, changeCoverageRatio(change) * 0.78))
  return {
    covered,
    total,
    missed: Math.max(0, total - covered),
    percent: total > 0 ? (covered / total) * 100 : 0,
  }
}

const OVERALL_GATE_KEYS = ["codeCoverage", "methodCoverage", "testsPassed"]
const IMPACT_GATE_KEYS = ["codeChangeCoverage", "changeMethodsCoverage", "passed"]

function sectionGateStatus(evaluation, gate, keys) {
  if (!gate?.set) {
    return "unset"
  }
  const relevant = evaluation.checks.filter((check) => keys.includes(check.key))
  return relevant.length > 0 && relevant.every((check) => check.pass) ? "pass" : "fail"
}

function tallySection(statuses) {
  return statuses.reduce(
    (summary, status) => {
      summary.total += 1
      if (status === "pass") {
        summary.passing += 1
      }
      if (status === "unset") {
        summary.unset += 1
      }
      return summary
    },
    { passing: 0, unset: 0, total: 0 }
  )
}

/**
 * Per-app pass/fail against that app's own quality gate, split into overall and impact checks.
 * @param {object[]} apps
 * @param {object[]} testProjects
 */
export function appSectionQualityGates(apps = [], testProjects = []) {
  const stats = statsByApp(testProjects)
  const byApp = {}
  apps.forEach((app) => {
    const gate = getAppQualityGate(app.appId)
    const row = stats[app.appId] ?? emptyAppStats()
    const evaluation = evaluateAppCoverageGate(
      app.appId,
      {
        codeCoverage: coverageRatio(app.coverage) * 100,
        methodCoverage: methodReading(app).percent,
        testsExecuted: row.testsExecuted,
        testsPassed: row.testsPassed,
        codeChangeCoverage: changeCoverageRatio(app.changeCoverage) * 100,
        changeMethodsCoverage: changeMethodReading(app).percent,
        neverExecuted: row.neverExecuted,
        impacted: row.impacted || app.impactedTests || 0,
        passed: row.passed,
      },
      { includeChange: true, gate }
    )
    byApp[app.appId] = {
      overall: sectionGateStatus(evaluation, gate, OVERALL_GATE_KEYS),
      impact: sectionGateStatus(evaluation, gate, IMPACT_GATE_KEYS),
    }
  })
  const statuses = Object.values(byApp)
  return {
    byApp,
    overall: tallySection(statuses.map((item) => item.overall)),
    impact: tallySection(statuses.map((item) => item.impact)),
  }
}

function dash() {
  return <span className="release-tracks-apps-table__empty">—</span>
}

function buildReportHref(groupId, app) {
  const path = `/metrics/${groupId}/apps/${app.appId}/builds/${encodeURIComponent(app.buildId)}`
  if (!app.baselineBuildId) {
    return path
  }
  const params = new URLSearchParams({ baselineBuildId: app.baselineBuildId })
  return `${path}?${params.toString()}`
}

function AppCell({ groupId, app, showBaseline }) {
  const version = buildVersionLabel(app.buildId)
  const baseline = showBaseline ? buildVersionLabel(app.baselineBuildId) : undefined
  const body = (
    <span className="release-tracks-apps-table__app-block">
      <span className="release-tracks-apps-table__app">
        {version ? `${app.appId}:${version}` : app.appId}
      </span>
      <span
        className={`release-tracks-apps-table__baseline ${
          baseline ? "" : "release-tracks-apps-table__baseline--plain"
        }`}
      >
        {baseline ? `vs ${baseline}` : "\u00a0"}
      </span>
    </span>
  )
  if (!groupId || !app.buildId) {
    return body
  }
  return (
    <Link
      className="release-tracks-apps-table__app-link"
      to={buildReportHref(groupId, {
        ...app,
        baselineBuildId: baseline ? app.baselineBuildId : undefined,
      })}
    >
      {body}
    </Link>
  )
}

function CoverageValue({ ratio, target }) {
  const pass = ratio * 100 >= target
  return (
    <span
      className={`release-tracks-apps-table__coverage ${
        pass
          ? "release-tracks-apps-table__coverage--pass"
          : "release-tracks-apps-table__coverage--fail"
      }`}
    >
      {formatCoveragePercent(ratio)}
    </span>
  )
}

function ChangedMethodsCell({ percent, missed, target }) {
  const pass = percent >= target
  return (
    <span
      className={`release-tracks-apps-table__coverage ${
        pass
          ? "release-tracks-apps-table__coverage--pass"
          : "release-tracks-apps-table__coverage--fail"
      }`}
    >
      {Math.round(percent)}%
      {missed > 0 ? (
        <span className="release-tracks-apps-table__missed">
          {missed.toLocaleString()} missed
        </span>
      ) : null}
    </span>
  )
}

function TestBreakdown({ passed = 0, failed = 0, missed = 0 }) {
  const parts = [
    passed > 0 ? { key: "passed", text: `${passed.toLocaleString()} passed` } : null,
    failed > 0
      ? { key: "failed", text: `${failed.toLocaleString()} failed` }
      : null,
    missed > 0 ? { key: "missed", text: `${missed.toLocaleString()} missed` } : null,
  ].filter(Boolean)
  if (!parts.length) {
    return dash()
  }
  return (
    <span className="release-tracks-apps-table__breakdown">
      {parts.map((part, index) => (
        <span key={part.key}>
          {index > 0 ? <span className="release-tracks-apps-table__breakdown-sep">, </span> : null}
          <span className={`release-tracks-apps-table__breakdown-${part.key}`}>{part.text}</span>
        </span>
      ))}
    </span>
  )
}

function TooltipMetric({ label, children }) {
  return (
    <div className="app-report-tooltip__metric">
      <span className="app-report-tooltip__metric-label">{label}</span>
      <span className="app-report-tooltip__metric-value">{children}</span>
    </div>
  )
}

/**
 * By-app row summary for the app-size treemap tooltip: overall + impact QG rows.
 * @param {{
 *   app: object,
 *   testProjects?: object[],
 *   showChangeCoverage?: boolean,
 *   qualityGate?: object,
 * }} props
 */
export function AppReportTooltipCard({
  app,
  testProjects = [],
  showChangeCoverage = false,
  qualityGate,
}) {
  const stats = statsByApp(testProjects)
  const row = stats[app.appId] ?? emptyAppStats()
  const codeTarget = qualityGate?.totalCoverage ?? 70
  const methodTarget = qualityGate?.methodCoverage ?? 70
  const testsTarget = qualityGate?.minTestsPassedPercent ?? 80
  const changeTarget = qualityGate?.changeCoverage ?? 70
  const changeMethodsTarget = qualityGate?.changeMethodsCoverage ?? 70
  const impactedTarget = qualityGate?.minPassedPercent ?? 80

  const methods = methodReading(app)
  const testsExecuted = row.testsExecuted ?? 0
  const testsPercent = testsExecuted > 0 ? ((row.testsPassed ?? 0) / testsExecuted) * 100 : 100
  const overallPass =
    coverageRatio(app.coverage) * 100 >= codeTarget &&
    methods.percent >= methodTarget &&
    testsPercent >= testsTarget
  const overallStatus = overallPass ? "pass" : "fail"

  const changeMethods = changeMethodReading(app)
  const impactedTotal = row.impacted ?? app.impactedTests ?? 0
  const failed = row.failed ?? 0
  const missed = row.neverExecuted ?? 0
  const passed = row.passed ?? Math.max(0, impactedTotal - missed - failed)
  const passedRatio = impactedTotal > 0 ? (passed / impactedTotal) * 100 : 100
  const impactPass =
    changeCoverageRatio(app.changeCoverage) * 100 >= changeTarget &&
    changeMethods.percent >= changeMethodsTarget &&
    passedRatio >= impactedTarget
  const impactStatus = showChangeCoverage ? (impactPass ? "pass" : "fail") : null

  return (
    <div className="app-report-tooltip">
      <div className="app-report-tooltip__app">
        <AppCell app={app} showBaseline={showChangeCoverage} />
      </div>

      <div
        className={`app-report-tooltip__section app-report-tooltip__section--${overallStatus}`}
      >
        <div className="app-report-tooltip__section-head">
          <span
            className={`release-tracks-apps-table__gate release-tracks-apps-table__gate--${overallStatus}`}
          >
            Overall Testing
          </span>
        </div>
        <div className="app-report-tooltip__metrics">
          <TooltipMetric label="Code">
            <CoverageValue ratio={coverageRatio(app.coverage)} target={codeTarget} />
          </TooltipMetric>
          <TooltipMetric label="Methods">
            <CoverageValue ratio={methods.percent / 100} target={methodTarget} />
          </TooltipMetric>
          <TooltipMetric label="Tests">
            {testsExecuted > 0 ? (
              <TestBreakdown passed={row.testsPassed} failed={row.testsFailed} />
            ) : (
              dash()
            )}
          </TooltipMetric>
        </div>
      </div>

      {showChangeCoverage ? (
        <div
          className={`app-report-tooltip__section app-report-tooltip__section--${impactStatus}`}
        >
          <div className="app-report-tooltip__section-head">
            <span
              className={`release-tracks-apps-table__gate release-tracks-apps-table__gate--${impactStatus}`}
            >
              Impact Testing
            </span>
          </div>
          <div className="app-report-tooltip__metrics">
            <TooltipMetric label="Changed code">
              <CoverageValue
                ratio={changeCoverageRatio(app.changeCoverage)}
                target={changeTarget}
              />
            </TooltipMetric>
            <TooltipMetric label="Changed methods">
              {changeMethods.total > 0 ? (
                <ChangedMethodsCell
                  percent={changeMethods.percent}
                  missed={changeMethods.missed}
                  target={changeMethodsTarget}
                />
              ) : (
                dash()
              )}
            </TooltipMetric>
            <TooltipMetric label="Impacted tests">
              {impactedTotal > 0 ? (
                <TestBreakdown passed={passed} failed={failed} missed={missed} />
              ) : (
                <span className="release-tracks-apps-table__empty">No impacted tests</span>
              )}
            </TooltipMetric>
          </div>
        </div>
      ) : null}
    </div>
  )
}

/**
 * @param {{
 *   apps: object[],
 *   testProjects?: object[],
 *   showChangeCoverage?: boolean,
 *   groupId?: string,
 *   qualityGate?: { totalCoverage?: number, changeCoverage?: number },
 * }} props
 */
export function AppsReportTable({
  apps,
  testProjects = [],
  showChangeCoverage = false,
  groupId,
  qualityGate,
}) {
  const [sortBy, setSortBy] = useState(null)
  const [sortOrder, setSortOrder] = useState(null)
  useAppRowFocus(apps)
  const stats = statsByApp(testProjects)
  const codeTarget = qualityGate?.totalCoverage ?? 70
  const methodTarget = qualityGate?.methodCoverage ?? 70
  const testsTarget = qualityGate?.minTestsPassedPercent ?? 80
  const changeTarget = qualityGate?.changeCoverage ?? 70
  const changeMethodsTarget = qualityGate?.changeMethodsCoverage ?? 70
  const impactedTarget = qualityGate?.minPassedPercent ?? 80

  const handleSortChange = ({ sortBy: nextSortBy, sortOrder: nextSortOrder }) => {
    setSortBy(nextSortBy)
    setSortOrder(nextSortOrder)
  }

  const overallStatus = (app) => {
    const methods = methodReading(app)
    const row = stats[app.appId]
    const executed = row?.testsExecuted ?? 0
    const testsPercent = executed > 0 ? ((row?.testsPassed ?? 0) / executed) * 100 : 100
    const pass =
      coverageRatio(app.coverage) * 100 >= codeTarget &&
      methods.percent >= methodTarget &&
      testsPercent >= testsTarget
    return pass ? "pass" : "fail"
  }

  const impactStatus = (app) => {
    if (!showChangeCoverage) {
      return null
    }
    const methods = changeMethodReading(app)
    const row = stats[app.appId]
    const total = row?.impacted ?? app.impactedTests ?? 0
    const passed =
      row?.passed ?? Math.max(0, total - (row?.neverExecuted ?? 0) - (row?.failed ?? 0))
    const passedRatio = total > 0 ? (passed / total) * 100 : 100
    const pass =
      changeCoverageRatio(app.changeCoverage) * 100 >= changeTarget &&
      methods.percent >= changeMethodsTarget &&
      passedRatio >= impactedTarget
    return pass ? "pass" : "fail"
  }

  const sectionCell = (status, divider = false) => ({
    className: [
      status
        ? `release-tracks-apps-table__section release-tracks-apps-table__section--${status}`
        : "",
      divider ? "release-tracks-apps-table__section-end" : "",
    ]
      .filter(Boolean)
      .join(" "),
  })

  const columns = [
    {
      title: "App",
      dataIndex: "appId",
      key: "appId",
      fixed: "left",
      render: (_, app) => (
        <AppCell groupId={groupId} app={app} showBaseline={showChangeCoverage} />
      ),
    },
    {
      title: "Overall Testing",
      key: "overall",
      onHeaderCell: () => ({ className: "release-tracks-apps-table__section-end" }),
      children: [
        {
          title: (
            <TableColumnSortHeader
              title="Code"
              options={CODE_SORT_OPTIONS}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
            />
          ),
          key: "code",
          onCell: (app) => sectionCell(overallStatus(app)),
          render: (_, app) => (
            <CoverageValue ratio={coverageRatio(app.coverage)} target={codeTarget} />
          ),
        },
        {
          title: (
            <TableColumnSortHeader
              title="Methods"
              options={METHODS_SORT_OPTIONS}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
            />
          ),
          key: "methods",
          onCell: (app) => sectionCell(overallStatus(app)),
          render: (_, app) => (
            <CoverageValue ratio={methodReading(app).percent / 100} target={methodTarget} />
          ),
        },
        {
          title: (
            <TableColumnSortHeader
              title="Tests"
              options={TESTS_SORT_OPTIONS}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
            />
          ),
          key: "passedTests",
          onHeaderCell: () => ({ className: "release-tracks-apps-table__section-end" }),
          onCell: (app) => sectionCell(overallStatus(app), true),
          render: (_, app) => {
            const row = stats[app.appId]
            const total = row?.testsExecuted ?? 0
            if (total <= 0) {
              return dash()
            }
            return (
              <TestBreakdown passed={row.testsPassed} failed={row.testsFailed} />
            )
          },
        },
      ],
    },
    {
      title: "Impact Testing",
      key: "impact",
      children: [
        {
          title: (
            <TableColumnSortHeader
              title="Changed code"
              options={CHANGED_CODE_SORT_OPTIONS}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
            />
          ),
          key: "changedCode",
          width: 140,
          onCell: (app) => sectionCell(impactStatus(app)),
          render: (_, app) =>
            showChangeCoverage ? (
              <CoverageValue
                ratio={changeCoverageRatio(app.changeCoverage)}
                target={changeTarget}
              />
            ) : (
              dash()
            ),
        },
        {
          title: (
            <TableColumnSortHeader
              title="Changed methods"
              options={CHANGED_METHODS_SORT_OPTIONS}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
            />
          ),
          key: "changedMethods",
          width: 168,
          onCell: (app) => sectionCell(impactStatus(app)),
          render: (_, app) => {
            if (!showChangeCoverage) {
              return dash()
            }
            const methods = changeMethodReading(app)
            if (methods.total <= 0) {
              return dash()
            }
            return (
              <ChangedMethodsCell
                percent={methods.percent}
                missed={methods.missed}
                target={changeMethodsTarget}
              />
            )
          },
        },
        {
          title: (
            <TableColumnSortHeader
              title="Impacted tests"
              options={IMPACTED_TESTS_SORT_OPTIONS}
              sortBy={sortBy}
              sortOrder={sortOrder}
              onSortChange={handleSortChange}
            />
          ),
          key: "impacted",
          width: 240,
          onCell: (app) => sectionCell(impactStatus(app)),
          render: (_, app) => {
            if (!showChangeCoverage) {
              return dash()
            }
            const row = stats[app.appId]
            const total = row?.impacted ?? app.impactedTests ?? 0
            const failed = row?.failed ?? 0
            const missed = row?.neverExecuted ?? 0
            const passed = row?.passed ?? Math.max(0, total - missed - failed)
            if (total <= 0) {
              return <span className="release-tracks-apps-table__empty">No impacted tests</span>
            }
            return (
              <TestBreakdown passed={passed} failed={failed} missed={missed} />
            )
          },
        },
      ],
    },
  ]

  return (
    <Table
      className="release-tracks-apps-table"
      rowKey="appId"
      size="small"
      pagination={{
        pageSize: 20,
        showSizeChanger: true,
        pageSizeOptions: ["10", "20", "50", "100"],
        showTotal: (total) => `${total} total`,
      }}
      sticky
      scroll={{ x: "max-content" }}
      columns={columns}
      dataSource={apps}
      locale={{ emptyText: "No apps on this milestone." }}
    />
  )
}
