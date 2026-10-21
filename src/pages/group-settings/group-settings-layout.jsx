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
import { Select, Tabs, Typography, message } from "antd"
import { SettingOutlined } from "@ant-design/icons"
import { Outlet, useLocation, useNavigate, useParams } from "react-router-dom"
import {
  AppBreadcrumb,
  AppSectionChrome,
} from "../../components/app-breadcrumb/app-breadcrumb"
import * as API from "../../modules/metrics/api-metrics"
import { DataCollectionSettingsTipBanner } from "../metrics/groups/data-collection-settings/data-collection-settings-tip-banner"
import { DataManagementTipBanner } from "../metrics/groups/data-management/data-management-tip-banner"
import {
  GROUP_SETTINGS_ROOT,
  GROUP_SETTINGS_TABS,
  groupSettingsPath,
} from "./paths"
import "./group-settings-layout.css"

const { Title, Paragraph } = Typography

function resolveActiveTab(pathname) {
  const segment = pathname.split("/").filter(Boolean).at(-1)
  return GROUP_SETTINGS_TABS.find((tab) => tab.path === segment)?.key ?? "data-management"
}

export function GroupSettingsLayout() {
  const { groupId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const [groups, setGroups] = useState([])
  const [groupsLoading, setGroupsLoading] = useState(true)
  const activeKey = resolveActiveTab(location.pathname)
  const activeTab =
    GROUP_SETTINGS_TABS.find((tab) => tab.key === activeKey) ?? GROUP_SETTINGS_TABS[0]

  useEffect(() => {
    let cancelled = false
    const fetchGroups = async () => {
      setGroupsLoading(true)
      try {
        const data = await API.getGroups()
        if (!cancelled) {
          setGroups(data)
        }
      } catch (error) {
        if (!cancelled) {
          message.error(`Failed to fetch groups. ${error?.message}`)
        }
      } finally {
        if (!cancelled) {
          setGroupsLoading(false)
        }
      }
    }
    fetchGroups()
    return () => {
      cancelled = true
    }
  }, [])

  const handleGroupChange = (nextGroupId) => {
    if (!nextGroupId) {
      navigate(GROUP_SETTINGS_ROOT)
      return
    }
    navigate(groupSettingsPath(nextGroupId, activeTab.path))
  }

  const handleTabChange = (key) => {
    const tab = GROUP_SETTINGS_TABS.find((item) => item.key === key)
    if (!tab || !groupId) {
      return
    }
    navigate(groupSettingsPath(groupId, tab.path))
  }

  const breadcrumbItems = [
    { label: "Group Settings", path: groupId ? groupSettingsPath(groupId) : GROUP_SETTINGS_ROOT },
    ...(groupId ? [{ label: groupId, path: groupSettingsPath(groupId) }] : []),
    ...(groupId ? [{ label: activeTab.label }] : []),
  ]

  return (
    <div className="group-settings-layout">
      <AppSectionChrome>
        <AppBreadcrumb rootIcon={<SettingOutlined />} items={breadcrumbItems} />
      </AppSectionChrome>
      <div className="group-settings-layout__body">
        <div className="group-settings-layout__header">
          <Title level={3} className="group-settings-layout__title">
            Group Settings
          </Title>
          <Select
            className="group-settings-layout__group-select"
            showSearch
            allowClear
            placeholder="Select group"
            loading={groupsLoading}
            value={groupId}
            options={groups.map((id) => ({ value: id, label: id }))}
            optionFilterProp="label"
            onChange={handleGroupChange}
          />
        </div>
        {groupId ? (
          <>
            <Tabs
              className="group-settings-layout__tabs"
              activeKey={activeKey}
              items={GROUP_SETTINGS_TABS.map(({ key, label }) => ({ key, label }))}
              onChange={handleTabChange}
            />
            <div className="group-settings-layout__tips">
              {activeKey === "data-management" ? <DataManagementTipBanner /> : null}
              {activeKey === "data-collection-settings" ? (
                <DataCollectionSettingsTipBanner />
              ) : null}
            </div>
            <Outlet />
          </>
        ) : (
          <div className="group-settings-layout__empty">
            <Paragraph type="secondary" style={{ marginBottom: 0 }}>
              Select a group to manage data retention, metrics processing, and Smart Coverage
              Setting.
            </Paragraph>
          </div>
        )}
      </div>
    </div>
  )
}
