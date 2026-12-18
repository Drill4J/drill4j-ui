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
import { message, Skeleton } from "antd"
import {
  BuildHeaderIdentity,
  BuildVersionControl,
} from "../../pages/metrics/groups/build-detail/build-info"
import * as API from "../../modules/metrics/api-metrics"
import "../../pages/metrics/groups/release-tracks/release-tracks.css"
import "../../pages/metrics/groups/build-detail/build-detail-layout.css"

/**
 * Selected affected build, in the same header style as the build report:
 * group:app:version, liveness, and version control.
 *
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   buildId: string,
 * }} props
 */
export function SessionSelectedBuildPanel({ groupId, appId, buildId }) {
  const [build, setBuild] = useState()
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    const loadBuild = async () => {
      setLoading(true)
      try {
        const detail = await API.getBuildDetail(groupId, appId, buildId)
        if (!cancelled) {
          setBuild(detail)
        }
      } catch (error) {
        if (!cancelled) {
          setBuild(undefined)
          message.error(`Failed to fetch build details. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setLoading(false)
        }
      }
    }

    loadBuild()
    return () => {
      cancelled = true
    }
  }, [groupId, appId, buildId])

  if (loading) {
    return <Skeleton active title={{ width: "32%" }} paragraph={{ rows: 1 }} />
  }

  return (
    <div className="app-quality-gate-header app-quality-gate-header--summary">
      <header className="app-quality-gate-header__header">
        <div className="app-quality-gate-header__identity">
          <BuildHeaderIdentity build={build} groupId={groupId} appId={build?.appId} />
        </div>
        <BuildVersionControl build={build} groupId={groupId} appId={build?.appId} />
      </header>
    </div>
  )
}
