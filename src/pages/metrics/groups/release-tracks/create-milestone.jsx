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
import { Alert, Button, Form, Input, Select, Space, Spin, Switch, Table, Typography, message } from "antd"
import { Link, useNavigate, useParams } from "react-router-dom"
import { PagedSearchSelect } from "../../../../components/metrics/paged-search-select"
import { getBuilds } from "../../../../modules/metrics/api-metrics"
import { listMilestones, listReleaseTracks, saveMilestone } from "../../../../modules/metrics/api-release-tracks"
import { milestonePath, releaseTrackPath } from "./paths"
import "./release-tracks.css"

const { Title, Text } = Typography
const buildOption = (build) => ({ value: build.id, label: build.id })

function BuildSelect({ groupId, appId, value, onChange }) {
  const loadPage = useCallback(({ query, page, pageSize }) =>
    getBuilds({ groupId, appId, buildVersion: query, page, pageSize }), [groupId, appId])
  return <PagedSearchSelect loadPage={loadPage} toOption={buildOption} value={value}
    onChange={onChange} valueEqualsLabel />
}

function trackApps(tracks, trackId) {
  const track = tracks.find((item) => item.trackId === trackId)
  if (!track) throw new Error("Track not found.")
  if (!Array.isArray(track.apps) || track.apps.some((app) => typeof app !== "string" || !app)) {
    throw new Error("The track response does not contain a valid apps list.")
  }
  return track.apps
}

export function CreateMilestonePage() {
  const { groupId, trackId } = useParams()
  const navigate = useNavigate()
  const [apps, setApps] = useState([])
  const [included, setIncluded] = useState({})
  const [builds, setBuilds] = useState({})
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(undefined)
    setIncluded({})
    setBuilds({})
    listReleaseTracks(groupId).then((tracks) => {
      const result = trackApps(tracks, trackId)
      if (!cancelled) setApps(result)
    }).catch((failure) => {
      if (!cancelled) setError(`Failed to load track applications. ${failure.message}`)
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [groupId, trackId])

  const handleCreate = async (values) => {
    const milestoneId = values.version.trim()
    const selected = apps.filter((appId) => included[appId])
    if (!selected.length) {
      message.error("Include at least one application.")
      return
    }
    if (selected.some((appId) => !builds[appId])) {
      message.error("Select a build for every included application.")
      return
    }
    setSaving(true)
    try {
      const [milestones, tracks] = await Promise.all([listMilestones(groupId, trackId), listReleaseTracks(groupId)])
      if (milestones.some((item) => item.milestoneId.toLowerCase() === milestoneId.toLowerCase())) {
        message.error("A milestone with this version already exists.")
        return
      }
      const currentApps = trackApps(tracks, trackId)
      if (selected.some((appId) => !currentApps.includes(appId))) {
        throw new Error("The track applications changed. Reload this page and select applications again.")
      }
      await saveMilestone(groupId, trackId, milestoneId,
        selected.map((appId) => ({ appId, buildId: builds[appId] })), values.testProjects ?? [])
      message.success(`Milestone "${milestoneId}" created`)
      navigate(milestonePath(groupId, trackId, milestoneId))
    } catch (failure) {
      message.error(`Failed to create milestone. ${failure.message}`)
    } finally {
      setSaving(false)
    }
  }

  const columns = [
    { title: "Include", key: "include", width: 88, render: (_, appId) =>
      <Switch size="small" aria-label={`Include ${appId}`} checked={!!included[appId]}
        onChange={(checked) => setIncluded((current) => ({ ...current, [appId]: checked }))} /> },
    { title: "App", key: "appId", render: (appId) => <Text strong>{appId}</Text> },
    { title: "Build", key: "buildId", render: (_, appId) => included[appId] &&
      <BuildSelect groupId={groupId} appId={appId} value={builds[appId]}
        onChange={(buildId) => setBuilds((current) => ({ ...current, [appId]: buildId }))} /> },
  ]

  return <div className="release-tracks-create">
    <Title level={3} className="release-tracks-create__title">New milestone</Title>
    <p className="release-tracks-create__hint">Track <Text strong>{trackId}</Text></p>
    {loading && <Spin />}
    {error && <Alert type="error" showIcon message={error} />}
    {!loading && !error && <Form layout="vertical" onFinish={handleCreate}>
      <Form.Item label="Version" name="version" rules={[{ required: true, whitespace: true, message: "Version is required" }]}>
        <Input placeholder="release-0.13.0" style={{ maxWidth: 360 }} />
      </Form.Item>
      <Table rowKey={(appId) => appId} size="small" pagination={false} columns={columns} dataSource={apps} />
      <Form.Item label="Test project IDs" name="testProjects">
        <Select mode="tags" style={{ maxWidth: 480 }} />
      </Form.Item>
      <Space style={{ marginTop: 16 }}>
        <Button type="primary" htmlType="submit" loading={saving}>Create milestone</Button>
        <Link to={releaseTrackPath(groupId, trackId)}>Cancel</Link>
      </Space>
    </Form>}
  </div>
}
