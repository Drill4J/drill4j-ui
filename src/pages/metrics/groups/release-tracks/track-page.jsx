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
import { useMemo } from "react"
import { Button, Table, Typography } from "antd"
import { LineChartOutlined, PlusOutlined } from "@ant-design/icons"
import { Link, useNavigate, useParams } from "react-router-dom"
import { buildGateSummary } from "./milestone-overview"
import {
  formatCreatedAt,
  getMilestone,
  getMilestonesForTrack,
  getPreviousMilestone,
  getTrack,
  milestonePath,
  MOCK_TEST_PROJECTS,
  newMilestonePath,
  trackTrendsPath,
} from "./mock-data"
import { DEFAULT_QUALITY_GATE, evaluateQualityGate } from "./quality-gate"
import "./release-tracks.css"

const { Text, Title } = Typography

function GateStatus({ status }) {
  if (!status) {
    return <Text type="secondary">—</Text>
  }
  return (
    <span className={`milestone-overview__gate-badge milestone-overview__gate-badge--${status}`}>
      <i className="milestone-overview__gate-dot" aria-hidden="true" />
      {status === "pass" ? "Passing" : "Failing"}
    </span>
  )
}

function milestoneQualityGates(milestone) {
  const apps = milestone.appRows ?? milestone.apps ?? []
  const testProjects = milestone.testProjects ?? MOCK_TEST_PROJECTS
  const previous = getPreviousMilestone(milestone)
  const hasImpact = Boolean(previous && milestone.impact)
  const summary = buildGateSummary(apps, testProjects, milestone.coverage, milestone.impact)
  const result = evaluateQualityGate(apps, DEFAULT_QUALITY_GATE, summary, hasImpact)
  return {
    coverage: result.coverage,
    impact: hasImpact ? result.impact : null,
  }
}

export function TrackPage() {
  const { groupId, trackId } = useParams()
  const navigate = useNavigate()
  const track = getTrack(trackId)
  const milestones = useMemo(
    () =>
      getMilestonesForTrack(trackId).map((milestone) => ({
        ...milestone,
        qualityGates: milestoneQualityGates(milestone),
      })),
    [trackId]
  )

  const columns = [
    {
      title: "Milestone",
      dataIndex: "version",
      key: "version",
      render: (version, row) => (
        <Link to={milestonePath(groupId, trackId, row.id)}>{version}</Link>
      ),
    },
    {
      title: "Overall Testing",
      key: "overallGate",
      render: (_, row) => <GateStatus status={row.qualityGates.coverage} />,
    },
    {
      title: "Impact Testing",
      key: "impactGate",
      render: (_, row) => <GateStatus status={row.qualityGates.impact} />,
    },
    {
      title: "Compared with",
      key: "previous",
      render: (_, row) => {
        if (!row.previousInTrackId) {
          return <Text type="secondary">First in track</Text>
        }
        const previous = getMilestone(trackId, row.previousInTrackId)
        return previous ? (
          <Link to={milestonePath(groupId, trackId, previous.id)}>{previous.version}</Link>
        ) : (
          row.previousInTrackId
        )
      },
    },
    {
      title: "Created",
      dataIndex: "createdAt",
      key: "createdAt",
      render: formatCreatedAt,
    },
  ]

  if (!track) {
    return (
      <div className="release-tracks-page">
        <Text type="secondary">Track not found.</Text>
      </div>
    )
  }

  return (
    <div className="release-tracks-page">
      <div className="release-tracks-page__toolbar">
        <Title level={4} className="release-tracks-create__title">
          {track.name}
        </Title>
        <div className="release-tracks-page__actions">
          <Button
            icon={<LineChartOutlined />}
            onClick={() => navigate(trackTrendsPath(groupId, trackId))}
          >
            Trends
          </Button>
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate(newMilestonePath(groupId, trackId))}
          >
            New milestone
          </Button>
        </div>
      </div>
      <Table
        rowKey="id"
        size="small"
        pagination={false}
        columns={columns}
        dataSource={milestones}
        locale={{ emptyText: "No milestones on this track yet." }}
      />
    </div>
  )
}
