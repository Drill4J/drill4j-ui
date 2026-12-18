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
import { useOutletContext, useNavigate, useParams } from "react-router-dom"
import { TestProjectsSessionsTable } from "../../../../components/metrics/test-projects-sessions-table"
import { TestingSummary } from "./build-info"
import { useSectionFocusRef } from "./use-section-focus"

export const BuildTestsPage = () => {
  const { groupId, appId, buildId } = useParams()
  const navigate = useNavigate()
  const sessionsRef = useSectionFocusRef("sessions")
  const { sessionCount, testRunCount, statsLoading } = useOutletContext() ?? {}

  const handleSessionClick = (session) => {
    navigate(
      `/metrics/${groupId}/test-sessions/${encodeURIComponent(session.testSessionId)}?buildId=${encodeURIComponent(buildId)}&appId=${encodeURIComponent(appId)}`
    )
  }

  return (
    <div ref={sessionsRef} id="build-test-sessions" className="build-section-target">
      <div className="build-info build-info--plain">
        <TestingSummary
          sessionCount={sessionCount}
          testRunCount={testRunCount}
          statsLoading={statsLoading}
        />
      </div>
      <TestProjectsSessionsTable
        groupId={groupId}
        appId={appId}
        buildId={buildId}
        tallSkeleton
        onSessionClick={handleSessionClick}
      />
    </div>
  )
}
