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
import { Button, Table, Typography } from "antd"
import { PlusOutlined } from "@ant-design/icons"
import { Link, useNavigate, useParams } from "react-router-dom"
import {
  formatCreatedAt,
  getMilestonesForTrack,
  listTracks,
  milestonePath,
  newTrackPath,
  releaseTrackPath,
} from "./mock-data"
import "./release-tracks.css"

const { Text } = Typography

const CODE_TARGET = 70
const METHODS_TARGET = 70

function methodsPercent(coverage) {
  const total = coverage?.methodsTotal ?? 0
  if (total <= 0) {
    return null
  }
  return ((coverage.methodsCovered ?? 0) / total) * 100
}

function CheckLine({ label, value, target }) {
  if (value == null || Number.isNaN(value)) {
    return (
      <div className="release-tracks-qg__line">
        <span>{label}</span>
        <span className="release-tracks-qg__empty">—</span>
      </div>
    )
  }
  const pass = value >= target
  return (
    <div className={`release-tracks-qg__line release-tracks-qg__line--${pass ? "pass" : "fail"}`}>
      <span>{label}</span>
      <span>
        {Math.round(value)}% {pass ? "Passing" : "Failing"}
      </span>
    </div>
  )
}

function GateDetail({ title, baseline, checks }) {
  return (
    <div className="release-tracks-qg">
      {title ? <div className="release-tracks-qg__title">{title}</div> : null}
      {baseline ? <div className="release-tracks-qg__baseline">vs {baseline}</div> : null}
      {checks.map((check) => (
        <CheckLine key={check.label} {...check} />
      ))}
    </div>
  )
}

function latestGate(milestones) {
  const latest = milestones[0] ?? null
  const previous = milestones[1] ?? null
  if (!latest) {
    return null
  }
  const coverage = latest.coverage
  return {
    milestone: latest,
    previous,
    overall: [
      { label: "Code", value: coverage?.isolatedPercent ?? null, target: CODE_TARGET },
      { label: "Methods", value: methodsPercent(coverage), target: METHODS_TARGET },
      { label: "Tests", value: null, target: 80 },
    ],
  }
}

export function ReleaseTracksPage() {
  const { groupId } = useParams()
  const navigate = useNavigate()
  const tracks = listTracks().map((track) => {
    const milestones = getMilestonesForTrack(track.id)
    return {
      ...track,
      milestoneCount: milestones.length,
      latest: milestones[0] ?? null,
      gate: latestGate(milestones),
    }
  })

  const columns = [
    {
      title: "Name",
      dataIndex: "name",
      key: "name",
      render: (name, row) => <Link to={releaseTrackPath(groupId, row.id)}>{name}</Link>,
    },
    {
      title: "Milestones",
      dataIndex: "milestoneCount",
      key: "milestoneCount",
      width: 140,
    },
    {
      title: "Latest",
      key: "latest",
      render: (_, row) =>
        row.latest ? (
          <Link to={milestonePath(groupId, row.id, row.latest.id)}>{row.latest.version}</Link>
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Overall testing",
      key: "overall",
      render: (_, row) =>
        row.gate ? (
          <GateDetail checks={row.gate.overall} />
        ) : (
          <Text type="secondary">—</Text>
        ),
    },
    {
      title: "Impact testing",
      key: "impact",
      render: (_, row) => {
        if (!row.gate) {
          return <Text type="secondary">—</Text>
        }
        if (!row.gate.previous) {
          return <Text type="secondary">First milestone</Text>
        }
        const impact = row.gate.milestone.impact
        const changedMethods =
          impact == null ? null : (impact.newMethods ?? 0) + (impact.modifiedMethods ?? 0)
        return (
          <div className="release-tracks-qg">
            <div className="release-tracks-qg__baseline">vs {row.gate.previous.version}</div>
            <div className="release-tracks-qg__line">
              <span>Changed methods</span>
              <span>{changedMethods == null ? "—" : changedMethods.toLocaleString()}</span>
            </div>
            <div className="release-tracks-qg__line">
              <span>Impacted tests</span>
              <span>
                {impact?.impactedTests == null ? "—" : impact.impactedTests.toLocaleString()}
              </span>
            </div>
          </div>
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

  return (
    <div className="release-tracks-page">
      <Table rowKey="id" size="small" pagination={false} columns={columns} dataSource={tracks} />
      <div className="release-tracks-page__toolbar">
        <div className="release-tracks-page__actions">
          <Button
            type="primary"
            icon={<PlusOutlined />}
            onClick={() => navigate(newTrackPath(groupId))}
          >
            New track
          </Button>
        </div>
      </div>
    </div>
  )
}
