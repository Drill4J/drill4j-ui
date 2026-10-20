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
import { Button, Skeleton, Space, Tag, message } from "antd"
import { useParams } from "react-router-dom"
import { MetricsDataTable } from "../../../../../components/metrics/metrics-data-table"
import { BuildTabSkeleton } from "../../../../../components/metrics/build-tab-skeleton"
import { TableColumnFilterHeader } from "../../../../../components/metrics/table-column-filter-header"
import { TableColumnSortHeader } from "../../../../../components/metrics/table-column-sort-header"
import { TestProjectsTable } from "../../../../../components/metrics/test-projects-sessions-table"
import * as API from "../../../../../modules/metrics/api-metrics"
import { buildComparisonRequestBody, getComparisonScopeKey } from "../comparison-build-params"
import "./changes-table.css"

const IMPACTED_METHODS_SORT_OPTIONS = [
  {
    key: "impacted-methods-desc",
    label: "Impacted methods (high→low)",
    sortBy: "impactedMethods",
    sortOrder: "DESC",
  },
  {
    key: "impacted-methods-asc",
    label: "Impacted methods (low→high)",
    sortBy: "impactedMethods",
    sortOrder: "ASC",
  },
]

function metricCount(metrics, ...keys) {
  for (const key of keys) {
    if (metrics?.[key] != null && metrics[key] !== "") {
      return Number(metrics[key]) || 0
    }
  }
  return 0
}

/**
 * @param {{
 *   build: object,
 *   baselineBuild: object,
 *   methodSignature?: string,
 *   coverageFilters: { branches?: string[], envIds?: string[], testResults?: string[], testProjectIds?: string[] },
 *   onMethodSignatureChange: (value?: string) => void,
 *   onViewMethodsForTest: (testDefinitionId: string) => void,
 *   onTotalChange: (total: number) => void,
 * }} props
 */
export function ImpactedTestsSection({
  build,
  baselineBuild,
  methodSignature,
  coverageFilters,
  onMethodSignatureChange,
  onViewMethodsForTest,
  onTotalChange,
}) {
  const { groupId, appId } = useParams()
  const [rows, setRows] = useState([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(1)
  const [pageSize, setPageSize] = useState(20)
  const [loading, setLoading] = useState(true)
  const [sortBy, setSortBy] = useState()
  const [sortOrder, setSortOrder] = useState()
  const [testPath, setTestPath] = useState()
  const [testName, setTestName] = useState()
  const [testRunner, setTestRunner] = useState()
  const [testTag, setTestTag] = useState()
  const [testTaskId, setTestTaskId] = useState()
  const [testProjectId, setTestProjectId] = useState()
  const [filterOptions, setFilterOptions] = useState({
    testPaths: [],
    testNames: [],
    testRunners: [],
    testTags: [],
    testTaskIds: [],
    testProjectIds: [],
  })
  const [stats, setStats] = useState(null)
  const [statsLoading, setStatsLoading] = useState(true)
  const [testOutcome, setTestOutcome] = useState(null)

  const comparisonScopeKey = getComparisonScopeKey(build, baselineBuild)

  const toColumnFilterOptions = (options) =>
    options.map((value) => ({
      key: value || "__empty__",
      label: value || "—",
      value: [value],
    }))

  const handleSortChange = ({ sortBy: nextSortBy, sortOrder: nextSortOrder }) => {
    setSortBy(nextSortBy ?? undefined)
    setSortOrder(nextSortOrder ?? undefined)
  }

  const testColumns = useMemo(
    () => [
      {
        title: (
          <TableColumnFilterHeader
            searchable
            title="Path"
            placeholder="Test path"
            options={toColumnFilterOptions(filterOptions.testPaths)}
            value={testPath ? [testPath] : undefined}
            onChange={(value) => setTestPath(value?.[0])}
          />
        ),
        dataIndex: "testPath",
        key: "testPath",
        ellipsis: true,
      },
      {
        title: (
          <TableColumnFilterHeader
            searchable
            title="Name"
            placeholder="Test name"
            options={toColumnFilterOptions(filterOptions.testNames)}
            value={testName ? [testName] : undefined}
            onChange={(value) => setTestName(value?.[0])}
          />
        ),
        dataIndex: "testName",
        key: "testName",
        ellipsis: true,
      },
      {
        title: (
          <TableColumnFilterHeader
            searchable
            title="Runner"
            placeholder="Test runner"
            options={toColumnFilterOptions(filterOptions.testRunners)}
            value={testRunner ? [testRunner] : undefined}
            onChange={(value) => setTestRunner(value?.[0])}
          />
        ),
        dataIndex: "testRunner",
        key: "testRunner",
        width: 140,
      },
      {
        title: (
          <TableColumnFilterHeader
            searchable
            title="Test task"
            placeholder="Test task ID"
            options={toColumnFilterOptions(filterOptions.testTaskIds)}
            value={testTaskId ? [testTaskId] : undefined}
            onChange={(value) => setTestTaskId(value?.[0])}
          />
        ),
        dataIndex: "testTaskIds",
        key: "testTaskIds",
        width: 180,
        ellipsis: true,
        render: (value) => (value?.length ? value.join(", ") : "—"),
      },
      {
        title: (
          <TableColumnFilterHeader
            searchable
            title="Test project"
            placeholder="Test project"
            options={toColumnFilterOptions(filterOptions.testProjectIds)}
            value={testProjectId === undefined ? undefined : [testProjectId]}
            onChange={(value) =>
              setTestProjectId(value?.length ? value[0] : undefined)
            }
          />
        ),
        dataIndex: "testProjectId",
        key: "testProjectId",
        width: 180,
        ellipsis: true,
        render: (value) => value || "—",
      },
      {
        title: (
          <TableColumnFilterHeader
            searchable
            title="Tags"
            placeholder="Test tag"
            options={toColumnFilterOptions(filterOptions.testTags)}
            value={testTag ? [testTag] : undefined}
            onChange={(value) => setTestTag(value?.[0])}
          />
        ),
        dataIndex: "tags",
        key: "tags",
        render: (tags) =>
          tags?.length ? tags.map((tag) => <Tag key={tag}>{tag}</Tag>) : "—",
      },
      {
        title: (
          <TableColumnSortHeader
            title="Impacted methods"
            options={IMPACTED_METHODS_SORT_OPTIONS}
            sortBy={sortBy}
            sortOrder={sortOrder}
            onSortChange={handleSortChange}
          />
        ),
        dataIndex: "impactedMethods",
        key: "impactedMethods",
        width: 160,
        align: "right",
        render: (value, row) =>
          value > 0 ? (
            <Button
              type="link"
              size="small"
              onClick={(event) => {
                event.stopPropagation()
                onViewMethodsForTest(row.testDefinitionId)
              }}
            >
              {value}
            </Button>
          ) : (
            value
          ),
      },
    ],
    [
      filterOptions,
      onViewMethodsForTest,
      sortBy,
      sortOrder,
      testName,
      testPath,
      testProjectId,
      testRunner,
      testTag,
      testTaskId,
    ]
  )

  useEffect(() => {
    if (!groupId || !appId || !build?.buildVersion || !baselineBuild?.buildVersion) {
      setStats(null)
      setStatsLoading(false)
      return undefined
    }

    let cancelled = false
    setStatsLoading(true)

    API.getBuildDiffReport({
      groupId,
      appId,
      buildVersion: build.buildVersion,
      baselineBuildVersion: baselineBuild.buildVersion,
    })
      .then((report) => {
        if (cancelled) {
          return
        }
        const metrics = report?.metrics ?? {}
        const impacted = metricCount(metrics, "impacted_tests", "impactedTests")
        const passed = metricCount(metrics, "passed_impacted_tests", "passedImpactedTests")
        const failed = metricCount(metrics, "failed_impacted_tests", "failedImpactedTests")
        setStats({
          impacted,
          passed,
          failed,
          missed: Math.max(0, impacted - passed - failed),
        })
      })
      .catch((error) => {
        if (!cancelled) {
          message.error(`Failed to fetch impacted test totals. ${error?.message}`)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setStatsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [appId, baselineBuild?.buildVersion, build?.buildVersion, groupId])

  useEffect(() => {
    setPage(1)
  }, [
    testPath,
    testName,
    testRunner,
    testTag,
    testTaskId,
    testProjectId,
    testOutcome,
    methodSignature,
    coverageFilters,
    sortBy,
    sortOrder,
  ])

  useEffect(() => {
    let cancelled = false

    const loadOptions = async () => {
      try {
        const body = buildComparisonRequestBody(build, baselineBuild, {
          coverageBranches: coverageFilters.branches,
          coverageAppEnvIds: coverageFilters.envIds,
        })
        const options = await API.postImpactedTestsFilterOptions(body)
        if (!cancelled) {
          setFilterOptions({
            testPaths: options.testPaths ?? [],
            testNames: options.testNames ?? [],
            testRunners: options.testRunners ?? [],
            testTags: options.testTags ?? [],
            testTaskIds: options.testTaskIds ?? [],
            testProjectIds: options.testProjectIds ?? [],
          })
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch impacted test filter options. ${error?.message}`)
        }
      }
    }

    loadOptions()
    return () => {
      cancelled = true
    }
  }, [comparisonScopeKey, coverageFilters])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      setLoading(true)
      try {
        const body = buildComparisonRequestBody(build, baselineBuild, {
          methodSignature: methodSignature ?? undefined,
          testPath: testPath || undefined,
          testName: testName || undefined,
          testRunner: testRunner || undefined,
          testTag: testTag || undefined,
          testTaskId: testTaskId || undefined,
          testProjectId: testProjectId === undefined ? undefined : testProjectId,
          testOutcome: testOutcome || undefined,
          coverageBranches: coverageFilters.branches,
          coverageAppEnvIds: coverageFilters.envIds,
          sortBy,
          sortOrder,
          page,
          pageSize,
        })
        // TODO: pass impactStatuses (IMPACTED / NOT_IMPACTED / UNKNOWN_IMPACT); keep API default (IMPACTED) for now.
        const { data, paging } = await API.postImpactedTests(body)
        if (!cancelled) {
          setRows(data)
          setTotal(paging.total)
          onTotalChange(paging.total)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch impacted tests. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    load()
    return () => {
      cancelled = true
    }
  }, [
    comparisonScopeKey,
    methodSignature,
    testPath,
    testName,
    testRunner,
    testTag,
    testTaskId,
    testProjectId,
    testOutcome,
    coverageFilters,
    sortBy,
    sortOrder,
    page,
    pageSize,
    onTotalChange,
  ])

  const renderImpactedTestsTable = useCallback(
    () =>
      loading && rows.length === 0 ? (
        <BuildTabSkeleton />
      ) : (
        <MetricsDataTable
          rowKey="testDefinitionId"
          loading={loading}
          columns={testColumns}
          dataSource={rows}
          pagination={{ page, pageSize, total }}
          onTableChange={(pagination) => {
            setPage(pagination.current)
            setPageSize(pagination.pageSize)
          }}
          onRow={(record) => ({
            onClick: () => onViewMethodsForTest(record.testDefinitionId),
            style: { cursor: "pointer" },
          })}
        />
      ),
    [
      loading,
      onViewMethodsForTest,
      page,
      pageSize,
      rows,
      testColumns,
      total,
    ]
  )

  return (
    <>
      <div className="build-info build-info--plain">
        <section className="build-info-card">
          <h3 className="build-info-card__kicker">Impacted tests</h3>
          {statsLoading ? (
            <Skeleton active title={{ width: "40%" }} paragraph={{ rows: 1 }} />
          ) : (
            <div className="build-metrics">
              <ImpactStat
                label="Total"
                value={stats?.impacted}
                active={testOutcome == null}
                onClick={() => setTestOutcome(null)}
              />
              <ImpactStat
                label="Passed"
                value={stats?.passed}
                active={testOutcome === "PASSED"}
                onClick={() => setTestOutcome((current) => (current === "PASSED" ? null : "PASSED"))}
              />
              <ImpactStat
                label="Failed"
                value={stats?.failed}
                active={testOutcome === "FAILED"}
                onClick={() => setTestOutcome((current) => (current === "FAILED" ? null : "FAILED"))}
              />
              <ImpactStat
                label="Missed"
                value={stats?.missed}
                active={testOutcome === "MISSED"}
                onClick={() => setTestOutcome((current) => (current === "MISSED" ? null : "MISSED"))}
              />
            </div>
          )}
        </section>
      </div>
      {methodSignature && (
        <Space
          wrap
          className="comparison-filter-chip-row"
          style={{ display: "flex", marginBottom: 16 }}
        >
          <Tag
            className="comparison-filter-chip"
            color="blue"
            closable
            onClose={(event) => {
              event.preventDefault()
              onMethodSignatureChange(undefined)
            }}
          >
            Method signature: {methodSignature}
          </Tag>
        </Space>
      )}
      <TestProjectsTable
        countKey="impactedTestsCount"
        countTitle="Number of Impacted Tests"
        renderExpanded={renderImpactedTestsTable}
      />
    </>
  )
}

function ImpactStat({ label, value, active, onClick }) {
  const count = value == null || Number.isNaN(Number(value)) ? "—" : Number(value).toLocaleString()
  return (
    <button
      type="button"
      className={active ? "build-metric build-metric-button build-metric-button--active" : "build-metric build-metric-button"}
      aria-pressed={active}
      onClick={onClick}
    >
      <span className="build-metric__value">{count}</span>
      <span className="build-metric__label">{label}</span>
    </button>
  )
}
