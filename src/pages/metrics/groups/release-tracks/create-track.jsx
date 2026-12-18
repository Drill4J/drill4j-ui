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
import { Alert, Button, Form, Input, Select, Space, Typography, message } from "antd"
import { Link, useNavigate, useParams } from "react-router-dom"
import { getApplications } from "../../../../modules/metrics/api-metrics"
import { listReleaseTracks, saveReleaseTrack } from "../../../../modules/metrics/api-release-tracks"
import { releaseTrackPath, releaseTracksPath } from "./paths"
import "./release-tracks.css"

const { Title } = Typography

export function CreateTrackPage() {
  const { groupId } = useParams()
  const navigate = useNavigate()
  const [apps, setApps] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState()

  useEffect(() => {
    let cancelled = false
    setLoading(true)
    setError(undefined)
    getApplications(groupId).then((data) => {
      if (!cancelled) setApps(data)
    }).catch((failure) => {
      if (!cancelled) setError(`Failed to load applications. ${failure.message}`)
    }).finally(() => { if (!cancelled) setLoading(false) })
    return () => { cancelled = true }
  }, [groupId])

  const handleCreate = async (values) => {
    const name = values.name.trim()
    setSaving(true)
    try {
      const tracks = await listReleaseTracks(groupId)
      if (tracks.some((track) => track.trackId.toLowerCase() === name.toLowerCase())) {
        message.error("A track with this name already exists.")
        return
      }
      await saveReleaseTrack(groupId, name, values.apps ?? [])
      message.success(`Track "${name}" created`)
      navigate(releaseTrackPath(groupId, name))
    } catch (failure) {
      message.error(`Failed to create track. ${failure.message}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="release-tracks-create">
      <div>
        <Title level={3} className="release-tracks-create__title">
          New track
        </Title>
        <p className="release-tracks-create__hint">
          A track is a named line of milestones. The first milestone on it has coverage only; later
          ones are compared with the previous milestone on the same track.
        </p>
      </div>

      {error && <Alert type="error" showIcon message={error} />}
      <Form layout="vertical" onFinish={handleCreate}>
        <Form.Item
          label="Name"
          name="name"
          extra="Example: main, or special-for-customer-X"
          rules={[{ required: true, whitespace: true, message: "Name is required" }]}
        >
          <Input placeholder="main" style={{ maxWidth: 360 }} autoFocus />
        </Form.Item>
        <Form.Item label="Applications" name="apps">
          <Select mode="multiple" options={apps.map(({ appId }) => ({ value: appId, label: appId }))}
            loading={loading} disabled={loading || !!error} style={{ maxWidth: 480 }} />
        </Form.Item>

        <Space style={{ marginTop: 8 }}>
          <Button type="primary" htmlType="submit" disabled={loading || !!error} loading={saving}>
            Create track
          </Button>
          <Link to={releaseTracksPath(groupId)}>Cancel</Link>
        </Space>
      </Form>
    </div>
  )
}
