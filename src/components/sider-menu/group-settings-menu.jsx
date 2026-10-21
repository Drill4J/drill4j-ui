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
import { SettingOutlined } from "@ant-design/icons"
import { Link } from "react-router-dom"
import { GROUP_SETTINGS_ROOT, groupSettingsPath } from "../../pages/group-settings/paths"

export const GROUP_SETTINGS_MENU_KEY = GROUP_SETTINGS_ROOT

/** @param {string} pathname */
function groupIdFromPathname(pathname) {
  const metricsMatch = pathname.match(/^\/metrics\/([^/]+)/)
  if (metricsMatch) {
    return decodeURIComponent(metricsMatch[1])
  }
  const settingsMatch = pathname.match(/^\/group-settings\/([^/]+)/)
  if (settingsMatch) {
    return decodeURIComponent(settingsMatch[1])
  }
  return undefined
}

/** @param {string} pathname */
export function getGroupSettingsSelectedKeys(pathname) {
  return pathname.startsWith(GROUP_SETTINGS_ROOT) ? [GROUP_SETTINGS_MENU_KEY] : []
}

/**
 * @param {{ pathname: string }} [location]
 * @returns {import("antd").MenuProps["items"]}
 */
export function getGroupSettingsMenuItems(location) {
  const groupId = location?.pathname ? groupIdFromPathname(location.pathname) : undefined
  const to = groupId ? groupSettingsPath(groupId) : GROUP_SETTINGS_ROOT
  return [
    {
      key: GROUP_SETTINGS_MENU_KEY,
      icon: <SettingOutlined />,
      label: <Link to={to}>Group Settings</Link>,
    },
  ]
}
