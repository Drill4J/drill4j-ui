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
import { useEffect, useState } from "react"
import { Alert, Button, Table, Typography } from "antd"
import { PlusOutlined } from "@ant-design/icons"
import { Link, useNavigate, useParams } from "react-router-dom"
import { getMilestoneGateReport, listReleaseTracks } from "../../../../modules/metrics/api-release-tracks"
import { milestonePath, newTrackPath, releaseTrackPath } from "./paths"
import "./release-tracks.css"

function Gate({ result }) {
  if (!result) return <Typography.Text type="secondary">—</Typography.Text>
  if (result.loading) return <Typography.Text type="secondary">Loading...</Typography.Text>
  if (result.error) return <Typography.Text type="danger">{result.error}</Typography.Text>
  const report = result.data
  if (!report) return <Typography.Text type="secondary">Unavailable</Typography.Text>
  if (!report.codeCoveragePercentage && !report.methodsCoverage && !report.passedTests) {
    const status = report.status === "SELECT_BASELINE" ? "Select baseline"
      : report.status === "CALCULATING" ? "Calculating" : "Unavailable"
    return <Typography.Text type="secondary">{status}</Typography.Text>
  }
  return <div>{[
    ["Code", report.codeCoveragePercentage],
    ["Methods", report.methodsCoverage],
    ["Tests", report.passedTests],
  ].filter(([, value]) => value).map(([label, value]) => <div key={label}>
    {label}: <span>{value.valuePercentage == null ? "—" : `${Number(value.valuePercentage).toFixed(1)}%`}
    {" · "}{value.isPassed == null ? value.targetPercentage == null ? "Not set" : "Not evaluated" : value.isPassed ? "Passing" : "Failing"}</span>
  </div>)}</div>
}

export function ReleaseTracksPage() {
  const { groupId } = useParams()
  const navigate = useNavigate()
  const [tracks, setTracks] = useState([])
  const [reports, setReports] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(undefined)
    setTracks([])
    setReports({})
    listReleaseTracks(groupId).then((data) => {
      if (cancelled) return
      setTracks(data)
      data.forEach((track) => {
        if (!track.latest?.milestoneId) return
        ;["overall", "impact"].forEach((kind) => {
          const key = `${track.trackId}:${kind}`
          setReports((current) => ({ ...current, [key]: { loading: true } }))
          getMilestoneGateReport(groupId, track.trackId, track.latest.milestoneId, kind)
            .then((report) => {
              if (!cancelled) setReports((current) => ({ ...current, [key]: { data: report } }))
            }).catch((failure) => {
              if (!cancelled) setReports((current) => ({
                ...current, [key]: { error: `Failed to load ${kind} report: ${failure.message}` },
              }))
            })
        })
      })
    }).catch((failure) => {
      if (!cancelled) setError(`Failed to load release tracks. ${failure.message}`)
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [groupId])

  const columns = [
    { title: "Name", dataIndex: "trackId", render: (id) => <Link to={releaseTrackPath(groupId, id)}>{id}</Link> },
    { title: "Milestones", dataIndex: "milestoneCount" },
    { title: "Latest", render: (_, row) => row.latest
      ? <Link to={milestonePath(groupId, row.trackId, row.latest.milestoneId)}>{row.latest.milestoneId}</Link>
      : "—" },
    { title: "Overall testing", render: (_, row) => <Gate result={reports[`${row.trackId}:overall`]} /> },
    { title: "Impact testing", render: (_, row) => <Gate result={reports[`${row.trackId}:impact`]} /> },
    { title: "Created", dataIndex: "createdAt", render: (value) => value || "—" },
  ]

  return <div className="release-tracks-page">
    {error && <Alert type="error" showIcon message={error} />}
    <Table rowKey="trackId" size="small" pagination={false} columns={columns} dataSource={tracks} loading={loading} />
    <div className="release-tracks-page__toolbar"><Button type="primary" icon={<PlusOutlined />}
      onClick={() => navigate(newTrackPath(groupId))}>New track</Button></div>
  </div>
}
