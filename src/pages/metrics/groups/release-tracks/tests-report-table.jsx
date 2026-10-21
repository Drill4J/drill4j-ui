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
import { useState } from "react"
import { Table } from "antd"
import { getCoverageColor } from "../../../../components/charts/treemap-canvas/colors"
import { TableColumnSortHeader } from "../../../../components/metrics/table-column-sort-header"

function sumField(rows, field) {
  return rows.reduce((total, row) => total + (row[field] ?? 0), 0)
}

function empty(label) {
  return <span className="release-tracks-apps-table__empty">{label}</span>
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

const APPS_SORT_OPTIONS = numericSortOptions("apps", "Apps")

const TESTS_SORT_OPTIONS = [
  ...numericSortOptions("testsTotal", "Total"),
  ...numericSortOptions("testsPassed", "Passed"),
  ...numericSortOptions("testsFailed", "Failed"),
]

const IMPACTED_TESTS_SORT_OPTIONS = [
  ...numericSortOptions("impactedTotal", "Total"),
  ...numericSortOptions("impactedPassed", "Passed"),
  ...numericSortOptions("impactedMissed", "Missed"),
  ...numericSortOptions("impactedFailed", "Failed"),
]

function TestsCell({ passed, total, missed = 0, failed = 0 }) {
  const ratio = total > 0 ? passed / total : 1
  return (
    <div
      className="release-tracks-apps-table__impact"
      style={{ "--mark": getCoverageColor(ratio, "VIVID") }}
    >
      <div className="release-tracks-apps-table__impact-main">
        <span className="release-tracks-apps-table__impact-num">{passed.toLocaleString()}</span>
        <span className="release-tracks-apps-table__impact-den">/{total.toLocaleString()}</span>
        <span className="release-tracks-apps-table__impact-label">passed</span>
      </div>
      {missed > 0 || failed > 0 ? (
        <div className="release-tracks-apps-table__impact-aside">
          {missed > 0 ? <span>{missed.toLocaleString()} missed</span> : null}
          {missed > 0 && failed > 0 ? <span>, </span> : null}
          {failed > 0 ? (
            <span className="release-tracks-apps-table__failed">
              {failed.toLocaleString()} failed
            </span>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

function projectStats(project) {
  const apps = project.apps ?? []
  return {
    apps: apps.length,
    testsExecuted: sumField(apps, "testsExecuted"),
    testsPassed: sumField(apps, "testsPassed"),
    testsFailed: sumField(apps, "testsFailed"),
    impacted: sumField(apps, "impacted"),
    missed: sumField(apps, "neverExecuted"),
    impactedPassed: sumField(apps, "passed"),
    impactedFailed: sumField(apps, "failed"),
  }
}

/**
 * @param {{
 *   projects: object[],
 *   showImpact?: boolean,
 * }} props
 */
export function TestsReportTable({ projects, showImpact = false }) {
  const [sortBy, setSortBy] = useState(null)
  const [sortOrder, setSortOrder] = useState(null)

  const handleSortChange = ({ sortBy: nextSortBy, sortOrder: nextSortOrder }) => {
    setSortBy(nextSortBy)
    setSortOrder(nextSortOrder)
  }

  const columns = [
    {
      title: "Test project",
      dataIndex: "testProjectId",
      key: "testProjectId",
      render: (testProjectId, project) => (
        <span className="release-tracks-apps-table__app-block">
          <span className="release-tracks-apps-table__app">{testProjectId}</span>
          <span className="release-tracks-apps-table__baseline release-tracks-apps-table__baseline--plain">
            {project.testTypeName || "Other"}
          </span>
        </span>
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
      key: "executed",
      render: (_, project) => {
        const stats = projectStats(project)
        if (stats.testsExecuted <= 0) {
          return empty("No executed tests")
        }
        return (
          <TestsCell
            passed={stats.testsPassed}
            total={stats.testsExecuted}
            failed={stats.testsFailed}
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
      render: (_, project) => {
        if (!showImpact) {
          return empty("—")
        }
        const stats = projectStats(project)
        if (stats.impacted <= 0) {
          return empty("No impacted tests")
        }
        return (
          <TestsCell
            passed={stats.impactedPassed}
            total={stats.impacted}
            missed={stats.missed}
            failed={stats.impactedFailed}
          />
        )
      },
    },
    {
      title: (
        <TableColumnSortHeader
          title="Apps"
          options={APPS_SORT_OPTIONS}
          sortBy={sortBy}
          sortOrder={sortOrder}
          onSortChange={handleSortChange}
        />
      ),
      key: "apps",
      width: 100,
      render: (_, project) => projectStats(project).apps.toLocaleString(),
    },
  ]

  return (
    <Table
      className="release-tracks-apps-table"
      rowKey="testProjectId"
      size="small"
      pagination={{
        pageSize: 20,
        showSizeChanger: true,
        pageSizeOptions: ["10", "20", "50", "100"],
        showTotal: (total) => `${total} total`,
      }}
      columns={columns}
      dataSource={projects}
      locale={{ emptyText: "No test projects on this milestone." }}
    />
  )
}
