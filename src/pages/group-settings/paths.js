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

export const GROUP_SETTINGS_ROOT = "/group-settings"

export const GROUP_SETTINGS_TABS = [
  { key: "data-management", label: "Data Management", path: "data-management" },
  {
    key: "data-collection-settings",
    label: "Smart Coverage Setting",
    path: "data-collection-settings",
  },
]

/**
 * @param {string | undefined} groupId
 * @param {string} [tabPath]
 */
export function groupSettingsPath(groupId, tabPath = "data-management") {
  if (!groupId) {
    return GROUP_SETTINGS_ROOT
  }
  return `${GROUP_SETTINGS_ROOT}/${encodeURIComponent(groupId)}/${tabPath}`
}
