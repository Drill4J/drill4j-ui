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
import {
  ApartmentOutlined,
  AppstoreOutlined,
  BranchesOutlined,
  DatabaseOutlined,
  ExperimentOutlined,
  FileSearchOutlined,
  FilterOutlined,
  FlagOutlined,
  FundOutlined,
  LineChartOutlined,
  PieChartOutlined,
  StopOutlined,
  ThunderboltOutlined,
} from "@ant-design/icons"
import { Link } from "react-router-dom"

const METRICS_SUBMENU_KEY = "metrics-submenu"

/** Relative to `/metrics/:groupId`. More specific first. */
const PATH_ROUTES = {
  "apps/:appId/builds/:buildId/coverage": { level: "app", page: "code-coverage" },
  "apps/:appId/builds/:buildId/tests": { level: "app", page: "tests" },
  "apps/:appId/builds/:buildId/changes": { level: "app", page: "impacted-methods" },
  "apps/:appId/builds/:buildId/impacted-tests": { level: "app", page: "impacted-tests" },
  "apps/:appId/builds/:buildId/quality-gates": { level: "app", page: "quality-report" },
  "apps/:appId/builds/:buildId/impact": { level: "app", page: "build-impact" },
  "apps/:appId/builds/:buildId/comparison": { level: "app", page: "build-impact" },
  "apps/:appId/builds/:buildId": { level: "app", page: "quality-report" },
  "apps/:appId/trends": { level: "app", page: "trends" },
  "apps/:appId/method-ignore-rules": { level: "app", page: "exclusion-rules" },
  "apps/:appId": { level: "app", page: "builds" },
  "release-tracks/:trackId/milestones/new": { level: "release-tracks", page: "milestone-new" },
  "release-tracks/:trackId/milestones/:milestoneId/applications": {
    level: "release-tracks",
    page: "milestone-applications",
  },
  "release-tracks/:trackId/milestones/:milestoneId/tests": {
    level: "release-tracks",
    page: "milestone-tests",
  },
  "release-tracks/:trackId/milestones/:milestoneId": {
    level: "release-tracks",
    page: "milestone-applications",
  },
  "release-tracks/:trackId/trends": { level: "release-tracks", page: "track-trends" },
  "release-tracks/new": { level: "release-tracks", page: "track-new" },
  "release-tracks/:trackId": { level: "release-tracks", page: "track" },
  "release-tracks": { level: "release-tracks", page: "release-tracks" },
  "test-sessions/:testSessionId/coverage": { level: "test-sessions", page: "session-coverage" },
  "test-sessions/:testSessionId/builds": { level: "test-sessions", page: "session-coverage" },
  "test-sessions/:testSessionId": { level: "test-sessions", page: "session-files" },
  "test-sessions": { level: "test-sessions", page: "test-sessions" },
  "data-collection-settings": { level: "group", page: "data-collection-settings" },
  "data-management": { level: "group", page: "data-management" },
  "apps": { level: "group", page: "apps" },
  "": { level: "group", page: "release-tracks" },
}

function matchPattern(pattern, segments) {
  const keys = pattern === "" ? [] : pattern.split("/")
  if (keys.length !== segments.length) return undefined
  const params = {}
  for (let i = 0; i < keys.length; i += 1) {
    if (keys[i].startsWith(":")) {
      params[keys[i].slice(1)] = decodeURIComponent(segments[i])
    } else if (keys[i] !== segments[i]) {
      return undefined
    }
  }
  return params
}

function parseMetricsPath(pathname) {
  const empty = {
    level: "root",
    page: "root",
    groupId: undefined,
    appId: undefined,
    buildId: undefined,
    testSessionId: undefined,
    trackId: undefined,
    milestoneId: undefined,
  }
  if (!pathname.startsWith("/metrics")) return empty

  const [, groupSeg, ...rest] = pathname.split("/").filter(Boolean)
  if (!groupSeg || groupSeg === "groups") return empty

  const groupId = decodeURIComponent(groupSeg)
  for (const [pattern, meta] of Object.entries(PATH_ROUTES)) {
    const params = matchPattern(pattern, rest)
    if (params) {
      return {
        groupId,
        appId: undefined,
        buildId: undefined,
        testSessionId: undefined,
        trackId: undefined,
        milestoneId: undefined,
        ...params,
        ...meta,
      }
    }
  }
  return empty
}

function metricsPaths({ groupId, appId, buildId, testSessionId, trackId, milestoneId }) {
  const group = groupId ? `/metrics/${groupId}` : "/metrics"
  const sessions = groupId && `${group}/test-sessions`
  const releaseTracks = groupId && `${group}/release-tracks`
  const app = groupId && appId && `${group}/apps/${appId}`
  const build = app && buildId && `${app}/builds/${encodeURIComponent(buildId)}`
  const session = sessions && testSessionId && `${sessions}/${encodeURIComponent(testSessionId)}`
  const track = releaseTracks && trackId && `${releaseTracks}/${encodeURIComponent(trackId)}`
  const trackTrends = track && `${track}/trends`
  const milestoneNew = track && `${track}/milestones/new`
  const milestone = track && milestoneId && `${track}/milestones/${encodeURIComponent(milestoneId)}`
  const milestoneTests = milestone && `${milestone}/tests`

  return {
    group,
    sessions,
    releaseTracks,
    track,
    trackTrends,
    milestoneNew,
    milestone,
    milestoneTests,
    apps: groupId && `${group}/apps`,
    dataCollectionSettings: groupId && `${group}/data-collection-settings`,
    dataManagement: groupId && `${group}/data-management`,
    app,
    exclusionRules: app && `${app}/method-ignore-rules`,
    trends: app && `${app}/trends`,
    build,
    buildCoverage: build && `${build}/coverage`,
    buildTests: build && `${build}/tests`,
    buildChanges: build && `${build}/changes`,
    buildImpactedTests: build && `${build}/impacted-tests`,
    session,
    sessionCoverage: session && `${session}/coverage`,
  }
}

function linkItem(to, label, icon, search) {
  return {
    key: to,
    icon,
    label: <Link to={search ? { pathname: to, search } : to}>{label}</Link>,
  }
}

function divider(key) {
  return { type: "divider", key, className: "sider-menu-context-divider" }
}

function contextSection(key, label, children) {
  return {
    type: "group",
    key,
    className: "sider-menu-context-section",
    label: (
      <span className="sider-menu-context-label" title={label}>
        {label}
      </span>
    ),
    children,
  }
}

/** @param {{ pathname: string }} location */
export function getMetricsSelectedKeys(location) {
  const ctx = parseMetricsPath(location.pathname)
  const p = metricsPaths(ctx)
  const byPage = {
    root: "/metrics",
    apps: p.apps,
    "data-collection-settings": p.dataCollectionSettings,
    "data-management": p.dataManagement,
    "test-sessions": p.sessions,
    "session-files": p.session,
    "session-coverage": p.sessionCoverage,
    "release-tracks": p.releaseTracks,
    "track-new": p.releaseTracks,
    track: p.track,
    "track-trends": p.trackTrends,
    "milestone-new": p.milestoneNew,
    "milestone-applications": p.milestone,
    "milestone-tests": p.milestoneTests,
    builds: p.app,
    "exclusion-rules": p.exclusionRules,
    trends: p.trends,
    "quality-report": p.build,
    "code-coverage": p.buildCoverage,
    tests: p.buildTests,
    "impacted-methods": p.buildChanges,
    "impacted-tests": p.buildImpactedTests,
    "build-impact": new URLSearchParams(location.search).get("section") === "impacted-tests"
      ? p.buildImpactedTests
      : p.buildChanges,
  }
  const key = byPage[ctx.page]
  return key ? [key] : []
}

export function getMetricsOpenKeys() {
  return [METRICS_SUBMENU_KEY]
}

/** @param {string[]} keys */
export function mergeMenuOpenKeys(keys) {
  return [...new Set([METRICS_SUBMENU_KEY, ...keys])]
}

/** @returns {import("antd").MenuProps["items"]} */
export function getMetricsMenuItems(location) {
  const ctx = parseMetricsPath(location.pathname)
  const { level, page, groupId, appId, buildId, testSessionId, trackId, milestoneId } = ctx
  const p = metricsPaths(ctx)

  let children = []

  if (level === "root") {
    children = [
      {
        key: "/metrics",
        style: { display: "none" },
        label: <Link to="/metrics">Select group</Link>,
      },
    ]
  } else {
    children = [
      contextSection(`group-${groupId}`, groupId, [
        linkItem(p.releaseTracks, "Release tracks", <FlagOutlined />),
        linkItem(p.apps, "Apps", <AppstoreOutlined />),
        linkItem(p.sessions, "Test Sessions", <ExperimentOutlined />),
        linkItem(p.dataCollectionSettings, "Data Collection Settings", <FilterOutlined />),
        linkItem(p.dataManagement, "Data Management", <DatabaseOutlined />),
      ]),
    ]

    if (level === "app") {
      children.push(
        divider("group-app-divider"),
        contextSection(`app-${appId}`, appId, [
          linkItem(p.app, "Builds", <ApartmentOutlined />),
          linkItem(p.trends, "Trends", <LineChartOutlined />),
          linkItem(p.exclusionRules, "Exclusion rules", <StopOutlined />),
        ])
      )

      if (buildId) {
        children.push(
          divider("app-build-divider"),
          contextSection(`build-${buildId}`, "Build", [
            linkItem(p.build, "Quality Report", <PieChartOutlined />, location.search),
            linkItem(p.buildCoverage, "Code Coverage", <FundOutlined />, location.search),
            linkItem(p.buildTests, "Tests", <ThunderboltOutlined />, location.search),
            linkItem(p.buildChanges, "Impacted Methods", <BranchesOutlined />, location.search),
            linkItem(p.buildImpactedTests, "Impacted Tests", <ExperimentOutlined />, location.search),
          ])
        )
      }
    }

    if (level === "release-tracks" && trackId) {
      const childrenItems = [
        linkItem(p.track, "Milestones", <FlagOutlined />),
        linkItem(p.trackTrends, "Trends", <LineChartOutlined />),
      ]
      if (page === "milestone-new" && p.milestoneNew) {
        childrenItems.push(linkItem(p.milestoneNew, "New milestone", <FlagOutlined />))
      }
      children.push(
        divider("group-track-divider"),
        contextSection(`track-${trackId}`, trackId, childrenItems)
      )

      if (milestoneId && page !== "milestone-new") {
        children.push(
          divider("track-milestone-divider"),
          contextSection(`milestone-${milestoneId}`, "Milestone", [
            linkItem(p.milestone, "Applications", <AppstoreOutlined />),
            linkItem(p.milestoneTests, "Tests", <ThunderboltOutlined />),
          ])
        )
      }
    }

    if (level === "test-sessions" && testSessionId) {
      children.push(
        divider("group-session-divider"),
        contextSection(`session-${testSessionId}`, "Test Session", [
          linkItem(p.session, "Test files", <FileSearchOutlined />, location.search),
          linkItem(p.sessionCoverage, "Coverage", <FundOutlined />, location.search),
        ])
      )
    }
  }

  return [
    {
      key: METRICS_SUBMENU_KEY,
      icon: <LineChartOutlined />,
      className:
        level === "root"
          ? "ant-menu-submenu-selected sider-menu-metrics-root"
          : "sider-menu-metrics-root",
      label: (
        <Link
          to="/metrics"
          style={{ color: "inherit" }}
          onClick={(event) => event.stopPropagation()}
        >
          Metrics
        </Link>
      ),
      children,
    },
  ]
}
