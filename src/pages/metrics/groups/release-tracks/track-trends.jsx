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
import { Alert, Select, Spin, Typography } from "antd"
import { Link, useNavigate, useParams } from "react-router-dom"
import { TrendChart } from "../../../../components/charts/trend-chart"
import { getMilestoneGateReport, listMilestones, listReleaseTracks } from "../../../../modules/metrics/api-release-tracks"
import { milestonePath, releaseTrackPath } from "./paths"
import "./release-tracks.css"

export function TrackTrendsPage() {
  const { groupId, trackId } = useParams()
  const navigate = useNavigate()
  const [milestones, setMilestones] = useState([])
  const [baseline, setBaseline] = useState()
  const [points, setPoints] = useState([])
  const [loading, setLoading] = useState(true)
  const [reportsLoading, setReportsLoading] = useState(false)
  const [error, setError] = useState()
  const [reportError, setReportError] = useState()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(undefined)
    setMilestones([])
    setBaseline(undefined)
    Promise.all([listReleaseTracks(groupId), listMilestones(groupId, trackId)])
      .then(([tracks, items]) => {
        if (!tracks.some((track) => track.trackId === trackId)) throw new Error("Track not found.")
        if (!cancelled) {
          const ordered = [...items].sort((a, b) => a.createdAt.localeCompare(b.createdAt))
          setMilestones(ordered)
          setBaseline(ordered[0]?.milestoneId)
        }
      }).catch((failure) => {
        if (!cancelled) setError(`Failed to load trends. ${failure.message}`)
      }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [groupId, trackId])

  useEffect(() => {
    let cancelled = false
    setPoints([])
    setReportError(undefined)
    if (!baseline) return () => { cancelled = true }
    const start = milestones.findIndex((item) => item.milestoneId === baseline)
    if (start < 0) return () => { cancelled = true }
    setReportsLoading(true)
    Promise.all(milestones.slice(start).map(async (item, index) => {
      const overall = await getMilestoneGateReport(groupId, trackId, item.milestoneId, "overall")
      const impact = index === 0 ? null
        : await getMilestoneGateReport(groupId, trackId, item.milestoneId, "impact", baseline)
      return {
        milestoneId: item.milestoneId,
        buildLabel: item.milestoneId,
        coverage: overall?.codeCoveragePercentage?.valuePercentage ?? null,
        changes: impact?.codeCoveragePercentage?.valuePercentage ?? null,
        impacted: impact?.passedTests?.totalCount ?? null,
      }
    })).then((data) => {
      if (!cancelled) setPoints(data)
    }).catch((failure) => {
      if (!cancelled) setReportError(`Failed to load trend reports. ${failure.message}`)
    }).finally(() => { if (!cancelled) setReportsLoading(false) })
    return () => { cancelled = true }
  }, [groupId, trackId, milestones, baseline])

  const clickPoint = (point) => {
    if (point?.milestoneId) navigate(milestonePath(groupId, trackId, point.milestoneId))
  }
  const percent = (value) => `${Number(value).toFixed(1)}%`
  return <div className="release-tracks-trends">
    <Typography.Title level={3}>Trends across {trackId}</Typography.Title>
    <Link to={releaseTrackPath(groupId, trackId)}>Back to track</Link>
    {error && <Alert type="error" showIcon message={error} />}
    {reportError && <Alert type="error" showIcon message={reportError} />}
    {(loading || reportsLoading) && <Spin />}
    {!loading && !error && !milestones.length && <Typography.Paragraph>No milestones on this track yet.</Typography.Paragraph>}
    {milestones.length > 0 && <>
      <label>Baseline <Select value={baseline} style={{ minWidth: 220 }}
        options={milestones.map(({ milestoneId }) => ({ value: milestoneId, label: milestoneId }))}
        onChange={setBaseline} /></label>
      {!reportsLoading && !reportError && <>
        <TrendChart title="Coverage by milestone" chartType="area" percentScale data={points}
          series={[{ key: "coverage", label: "Code coverage", color: "#2f8eea", kind: "area" }]}
          yTickFormatter={percent} valueFormatter={percent} onPointClick={clickPoint} />
        <TrendChart title="Change coverage vs baseline" chartType="area" percentScale data={points}
          series={[{ key: "changes", label: "Change coverage", color: "#2f8eea", kind: "area" }]}
          yTickFormatter={percent} valueFormatter={percent} onPointClick={clickPoint} />
        <TrendChart title="Impacted tests vs baseline" chartType="area" integerScale data={points}
          series={[{ key: "impacted", label: "Impacted tests", color: "#2f8eea", kind: "area" }]}
          onPointClick={clickPoint} />
      </>}
    </>}
  </div>
}
