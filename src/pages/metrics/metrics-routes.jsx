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
import { createRoutesFromElements, Navigate, Outlet, Route, useParams } from "react-router-dom"
import { GroupMetricsLayout } from "./group-metrics-layout"
import { GroupsPage } from "./groups"
import { GroupAppsPage } from "./groups/group-apps"
import { AppDetailLayout } from "./groups/app-detail"
import { groupSettingsPath } from "../group-settings/paths"

/** Redirect former group-scoped settings paths to the top-level Group Settings area. */
function RedirectToGroupSettings({ tabPath = "data-management" }) {
  const { groupId } = useParams()
  return <Navigate to={groupSettingsPath(groupId, tabPath)} replace />
}
import { AppHubRoute } from "./groups/app-hub"
import { AppTrendsPage } from "./groups/app-trends"
import { MethodIgnoreRulesPage } from "./groups/method-ignore-rules"
import {
  BuildDetailLayout,
  BuildSummaryPage,
  BuildTestsPage,
  BuildImpactPage,
  BuildComparisonRedirect,
  BuildQualityGatesPage,
  BuildQualityReportRedirect,
} from "./groups/build-detail"
import { TestSessionsPage } from "./groups/test-sessions"
import {
  TestSessionLayout,
  TestSessionResultsPage,
  TestSessionBuildsRedirect,
} from "./groups/test-session-detail"
import { ReleaseTracksPage } from "./groups/release-tracks"
import { CreateTrackPage } from "./groups/release-tracks/create-track"
import { CreateMilestonePage } from "./groups/release-tracks/create-milestone"
import { MilestoneDetailLayout } from "./groups/release-tracks/milestone-layout"
import {
  MilestoneApplicationsPage,
  MilestoneChartsPage,
  MilestoneTestsPage,
} from "./groups/release-tracks/milestone-report"
import { TrackPage } from "./groups/release-tracks/track-page"
import { TrackTrendsPage } from "./groups/release-tracks/track-trends"
import { getMilestone, getTrack, releaseTrackPath } from "./groups/release-tracks/mock-data"

/**
 * Group is the metrics context (like Report Portal project).
 * `/metrics` — group selection; `/metrics/:groupId` — group home.
 *
 * `handle.breadcrumb`: static string | param name | `({ params, labels }) => string`
 */
export const metricsRoutes = (
  <>
    <Route index handle={{ breadcrumb: "Groups" }} element={<GroupsPage />} />
    <Route path=":groupId" handle={{ breadcrumb: "groupId" }} element={<GroupMetricsLayout />}>
      <Route index element={<Navigate to="release-tracks" replace />} />
      <Route
        path="apps"
        handle={{ breadcrumb: "Apps" }}
        element={<GroupAppsPage />}
      />
      <Route
        path="data-collection-settings"
        element={<RedirectToGroupSettings tabPath="data-collection-settings" />}
      />
      <Route
        path="data-management"
        element={<RedirectToGroupSettings tabPath="data-management" />}
      />
      <Route path="settings" element={<RedirectToGroupSettings />} />
      <Route path="apps/:appId" handle={{ breadcrumb: "appId" }} element={<Outlet />}>
        <Route element={<AppDetailLayout />}>
          <Route index element={<AppHubRoute />} />
          <Route
            path="trends"
            handle={{ breadcrumb: "Trends" }}
            element={<AppTrendsPage />}
          />
          <Route
            path="method-ignore-rules"
            handle={{ breadcrumb: "Exclusion rules" }}
            element={<MethodIgnoreRulesPage />}
          />
        </Route>
        <Route
          path="builds/:buildId"
          handle={{ breadcrumb: "buildId" }}
          element={<BuildDetailLayout />}
        >
          <Route index element={<BuildQualityGatesPage />} />
          <Route path="coverage" element={<BuildSummaryPage />} />
          <Route path="quality-gates" element={<BuildQualityReportRedirect />} />
          <Route path="tests" element={<BuildTestsPage />} />
          <Route path="changes" element={<BuildImpactPage />} />
          <Route path="impacted-tests" element={<BuildImpactPage />} />
          <Route path="impact" element={<BuildComparisonRedirect />} />
          <Route path="comparison" element={<BuildComparisonRedirect />} />
        </Route>
      </Route>
      <Route path="release-tracks" handle={{ breadcrumb: "Release tracks" }} element={<Outlet />}>
        <Route index element={<ReleaseTracksPage />} />
        <Route path="new" handle={{ breadcrumb: "New track" }} element={<CreateTrackPage />} />
        <Route
          path=":trackId"
          handle={{
            breadcrumb: ({ params }) => getTrack(params.trackId)?.name ?? params.trackId,
          }}
          element={<Outlet />}
        >
          <Route index element={<TrackPage />} />
          <Route path="trends" handle={{ breadcrumb: "Trends" }} element={<TrackTrendsPage />} />
          <Route
            path="milestones"
            handle={{
              breadcrumb: "Milestones",
              breadcrumbPath: ({ params }) => releaseTrackPath(params.groupId, params.trackId),
            }}
            element={<Outlet />}
          >
            <Route index element={<Navigate to=".." replace />} />
            <Route
              path="new"
              handle={{ breadcrumb: "New milestone" }}
              element={<CreateMilestonePage />}
            />
            <Route
              path=":milestoneId"
              handle={{
                breadcrumb: ({ params }) =>
                  getMilestone(params.trackId, params.milestoneId)?.version ?? params.milestoneId,
              }}
              element={<MilestoneDetailLayout />}
            >
              <Route index element={<MilestoneApplicationsPage />} />
              <Route path="applications" element={<Navigate to=".." replace />} />
              <Route path="tests" element={<MilestoneTestsPage />} />
              <Route path="charts" element={<MilestoneChartsPage />} />
            </Route>
          </Route>
        </Route>
      </Route>
      <Route path="test-sessions" handle={{ breadcrumb: "Test Sessions" }} element={<Outlet />}>
        <Route index element={<TestSessionsPage />} />
        <Route
          path=":testSessionId"
          handle={{ breadcrumb: "testSessionId" }}
          element={<TestSessionLayout />}
        >
          <Route index element={<TestSessionResultsPage />} />
          <Route path="builds" element={<TestSessionBuildsRedirect />} />
          <Route path="coverage" element={<TestSessionResultsPage />} />
        </Route>
      </Route>
    </Route>
  </>
)

/** Used by MetricsBreadcrumb via matchRoutes (works with BrowserRouter). */
export const metricsRouteTree = createRoutesFromElements(
  <Route path="/metrics">{metricsRoutes}</Route>
)
