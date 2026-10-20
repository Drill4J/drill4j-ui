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
import { useCallback, useEffect, useState } from "react"
import { message, Tabs } from "antd"
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom"
import { SessionResultsSummary } from "../../../../components/metrics/session-results-summary"
import * as API from "../../../../modules/metrics/api-metrics"
import { TEST_SESSION_TABS, resolveTestSessionTab } from "./session-tabs"
import "./results.css"

export const TestSessionLayout = () => {
  const { groupId, testSessionId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const activeKey = resolveTestSessionTab(location.pathname)
  const sessionBasePath = `/metrics/${groupId}/test-sessions/${encodeURIComponent(testSessionId)}`

  const [session, setSession] = useState()
  const [loading, setLoading] = useState(true)
  const [sessionSyncing, setSessionSyncing] = useState(true)
  const [sessionReportPending, setSessionReportPending] = useState(false)
  const [sessionRefreshKey, setSessionRefreshKey] = useState(0)

  useEffect(() => {
    let cancelled = false

    const syncAndRefresh = async () => {
      setSessionSyncing(true)
      setSessionReportPending(false)
      try {
        const result = await API.syncMetrics(groupId, { testSessionId })
        if (cancelled) {
          return
        }
        if (result.accepted) {
          setSessionReportPending(true)
          return
        }
        setSessionRefreshKey((key) => key + 1)
      } catch {
        // Best-effort: sync requires ADMIN and must not block the page.
      } finally {
        if (!cancelled) {
          setSessionSyncing(false)
        }
      }
    }

    syncAndRefresh()
    return () => {
      cancelled = true
    }
  }, [groupId, testSessionId])

  useEffect(() => {
    let cancelled = false

    const loadSession = async () => {
      setLoading(true)
      try {
        const detail = await API.getTestSessionDetail(groupId, testSessionId)
        if (!cancelled) {
          setSession(detail)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch test session. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadSession()
    return () => {
      cancelled = true
    }
  }, [groupId, testSessionId, sessionRefreshKey])

  const navigateToTab = useCallback(
    (key) => {
      const tab = TEST_SESSION_TABS.find((item) => item.key === key)
      if (!tab) {
        return
      }
      const pathname = tab.path ? `${sessionBasePath}/${tab.path}` : sessionBasePath
      navigate({ pathname, search: location.search })
    },
    [location.search, navigate, sessionBasePath]
  )

  return (
    <div className="test-session-layout">
      <SessionResultsSummary
        testSessionId={session?.testSessionId ?? testSessionId}
        testTaskId={session?.testTaskId}
        testProjectId={session?.testProjectId}
        sessionStartedAt={session?.sessionStartedAt}
        createdBy={session?.createdBy}
        result={session?.result}
        total={session?.testDefinitions}
        successful={session?.success}
        failures={session?.failed}
        smartSkips={session?.smartSkipped}
        skipped={session?.skipped}
        durationFormatted={session?.testDurationFormatted}
        timeSavedFormatted={session?.timeSavedFormatted}
        timeSaved={session?.timeSaved}
        loading={loading}
      />
      <Tabs
        className="test-session-layout__tabs"
        activeKey={activeKey}
        items={TEST_SESSION_TABS.map(({ key, label }) => ({ key, label }))}
        onChange={navigateToTab}
      />
      <Outlet
        context={{
          session,
          sessionLoading: loading,
          sessionSyncing,
          sessionReportPending,
          sessionRefreshKey,
        }}
      />
    </div>
  )
}
