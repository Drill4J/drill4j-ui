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
import { Typography } from "antd"
import { MinusOutlined, PlusOutlined } from "@ant-design/icons"
import { MetricsDataTable } from "./metrics-data-table"
import { TestSessionsListView } from "./test-sessions-list-view"
import "./test-projects-sessions-table.css"

const { Text } = Typography

/** Same catalog as coverage-by-test-type chart (release-tracks mock). */
export const MOCK_TEST_TYPES = {
  auto: "Auto",
  manual: "Manual",
  unit: "Unit",
  integration: "Integration",
  e2e: "E2E",
}

/** Mock test projects until the API exposes project-grouped rows. */
export const MOCK_TEST_PROJECTS = [
  {
    key: "playwright-e2e",
    name: "Playwright E2E",
    type: MOCK_TEST_TYPES.e2e,
    sessionsCount: 12,
    impactedTestsCount: 18,
  },
  {
    key: "backend-api",
    name: "backend - API tests",
    type: MOCK_TEST_TYPES.integration,
    sessionsCount: 8,
    impactedTestsCount: 24,
  },
  {
    key: "backend-unit",
    name: "backend - unit tests",
    type: MOCK_TEST_TYPES.unit,
    sessionsCount: 24,
    impactedTestsCount: 41,
  },
  {
    key: "auth-api",
    name: "auth - API tests",
    type: MOCK_TEST_TYPES.integration,
    sessionsCount: 5,
    impactedTestsCount: 9,
  },
  {
    key: "auth-unit",
    name: "auth - unit tests",
    type: MOCK_TEST_TYPES.unit,
    sessionsCount: 15,
    impactedTestsCount: 13,
  },
]

/**
 * Top-level test-project table. Expanding a row reveals nested content
 * (sessions list, impacted tests table, etc.).
 *
 * Expand/collapse uses +/- icons like the test-files tree.
 *
 * @param {{
 *   projects?: object[],
 *   countKey?: string,
 *   countTitle?: string,
 *   renderExpanded: (record: object) => import("react").ReactNode,
 *   panelLabel?: string,
 * }} props
 */
export function TestProjectsTable({
  projects = MOCK_TEST_PROJECTS,
  countKey = "sessionsCount",
  countTitle = "Number of Sessions",
  renderExpanded,
  panelLabel = "Test project",
}) {
  const [expandedKey, setExpandedKey] = useState(null)

  const handleExpand = useCallback((expanded, record) => {
    setExpandedKey(expanded ? record.key : null)
  }, [])

  const columns = useMemo(
    () => [
      {
        title: "Test Project",
        dataIndex: "name",
        key: "name",
        render: (value, record) => {
          const count = record[countKey] ?? 0
          const canExpand = count > 0
          const isExpanded = expandedKey === record.key
          const ExpandIcon = isExpanded ? MinusOutlined : PlusOutlined

          return (
            <span className="test-project-name-cell">
              {canExpand && <ExpandIcon className="test-project-expand-icon" aria-hidden />}
              <Text strong>{value}</Text>
            </span>
          )
        },
      },
      {
        title: "Type",
        dataIndex: "type",
        key: "type",
        width: 120,
        render: (value) => (
          <span className="test-project-type-tag">{value || "Other"}</span>
        ),
      },
      {
        title: countTitle,
        dataIndex: countKey,
        key: countKey,
        width: 180,
        render: (value) => value ?? 0,
      },
    ],
    [countKey, countTitle, expandedKey]
  )

  const expandable = useMemo(
    () => ({
      expandedRowKeys: expandedKey ? [expandedKey] : [],
      expandRowByClick: true,
      showExpandColumn: false,
      rowExpandable: (record) => (record[countKey] ?? 0) > 0,
      onExpand: handleExpand,
      expandedRowRender: (record) =>
        record.key === expandedKey && (
          <div className="test-projects-sessions-panel">
            <div className="test-projects-sessions-panel__header">
              <Text type="secondary">{panelLabel}:</Text> <Text strong>{record.name}</Text>
            </div>
            {renderExpanded(record)}
          </div>
        ),
    }),
    [countKey, expandedKey, handleExpand, panelLabel, renderExpanded]
  )

  return (
    <div className="test-projects-sessions-table">
      <MetricsDataTable
        rowKey="key"
        dataSource={projects}
        columns={columns}
        pagination={false}
        tableLayout="fixed"
        expandable={expandable}
        onRow={(record) => ({
          style: (record[countKey] ?? 0) > 0 ? { cursor: "pointer" } : undefined,
        })}
      />
    </div>
  )
}

/**
 * Test-project table that expands to the shared sessions list.
 *
 * @param {{
 *   groupId: string,
 *   buildId?: string,
 *   tallSkeleton?: boolean,
 *   onSessionClick: (session: object) => void,
 * }} props
 */
export function TestProjectsSessionsTable({
  groupId,
  buildId,
  tallSkeleton = false,
  onSessionClick,
}) {
  const renderExpanded = useCallback(
    () => (
      <TestSessionsListView
        groupId={groupId}
        buildId={buildId}
        tallSkeleton={tallSkeleton}
        onRowClick={onSessionClick}
      />
    ),
    [buildId, groupId, onSessionClick, tallSkeleton]
  )

  return (
    <TestProjectsTable
      countKey="sessionsCount"
      countTitle="Number of Sessions"
      renderExpanded={renderExpanded}
    />
  )
}
