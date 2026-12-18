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
import { message } from "antd"
import { TestSessionsTable } from "./test-sessions-table"
import { BuildTabSkeleton } from "./build-tab-skeleton"
import useAuth from "../../modules/auth/hooks/use-auth-hook"
import * as DataManagementAPI from "../../modules/data-management/api-data-management"
import * as API from "../../modules/metrics/api-metrics"
import { useTestSessionsSearchParams } from "../../pages/metrics/groups/build-detail/use-test-sessions-search-params"

/**
 * Shared paginated test sessions table for group list and build-scoped list.
 *
 * @param {{
 *   groupId: string,
 *   appId?: string, required together with buildId
 *   buildId?: string,
 *   onRowClick: (session: object) => void,
 *   tallSkeleton?: boolean,
 * }} props
 */
export function TestSessionsListView({ groupId, appId, buildId, onRowClick, tallSkeleton = false }) {
  const { isAdmin } = useAuth()
  const {
    page,
    pageSize,
    testTaskIds,
    testProjectIds,
    createdBys,
    results,
    sessionsSortBy,
    sessionsSortOrder,
    updateQueryParams,
    handleSortChange,
  } = useTestSessionsSearchParams()

  const [sessions, setSessions] = useState([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(tallSkeleton)
  const [deletingSessionId, setDeletingSessionId] = useState()
  const [refreshKey, setRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    const loadSessions = async () => {
      setLoading(true)
      try {
        const fetchSessions = buildId
          ? API.getBuildTestSessions({
              groupId,
              appId,
              buildId,
              testTaskIds,
              testProjectIds,
              createdBys,
              results,
              sortBy: sessionsSortBy,
              sortOrder: sessionsSortOrder,
              page,
              pageSize,
            })
          : API.getGroupTestSessions({
              groupId,
              testTaskIds,
              testProjectIds,
              createdBys,
              results,
              sortBy: sessionsSortBy,
              sortOrder: sessionsSortOrder,
              page,
              pageSize,
            })
        const { data, paging } = await fetchSessions
        if (!cancelled) {
          setSessions(data)
          setTotal(paging.total)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch test sessions. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadSessions()
    return () => {
      cancelled = true
    }
  }, [
    groupId,
    appId,
    buildId,
    testTaskIds,
    testProjectIds,
    createdBys,
    results,
    sessionsSortBy,
    sessionsSortOrder,
    page,
    pageSize,
    refreshKey,
  ])

  const handleDeleteSession = useCallback(
    async (session) => {
      setDeletingSessionId(session.testSessionId)
      try {
        const successMessage = await DataManagementAPI.deleteTestSession(
          groupId,
          session.testProjectId,
          session.testSessionId
        )
        message.success(successMessage)
        if (sessions.length === 1 && page > 1) {
          updateQueryParams({ page: page - 1 })
        } else {
          setRefreshKey((value) => value + 1)
        }
      } catch (error) {
        message.error(`Failed to delete test session. ${error.message}`)
      } finally {
        setDeletingSessionId(undefined)
      }
    },
    [groupId, page, sessions.length, updateQueryParams]
  )

  const pagination = useMemo(
    () => ({ page, pageSize, total }),
    [page, pageSize, total]
  )

  const handleTableChange = (tablePagination) => {
    updateQueryParams({
      page: tablePagination.current,
      pageSize: tablePagination.pageSize,
    })
  }

  return (
    tallSkeleton && loading && sessions.length === 0 ? (
      <BuildTabSkeleton />
    ) : (
    <TestSessionsTable
      sessions={sessions}
      loading={loading}
      pagination={pagination}
      sortBy={sessionsSortBy}
      sortOrder={sessionsSortOrder}
      onSortChange={handleSortChange}
      onTableChange={handleTableChange}
      onRowClick={onRowClick}
      isAdmin={isAdmin}
      deletingSessionId={deletingSessionId}
      onDelete={handleDeleteSession}
    />
    )
  )
}
