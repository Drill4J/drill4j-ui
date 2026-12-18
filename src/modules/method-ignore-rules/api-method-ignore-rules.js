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
import axios from "axios"
import { runCatching } from "../util"

const scopePath = (groupId, appId, buildId) =>
  `/groups/${encodeURIComponent(groupId)}/apps/${encodeURIComponent(appId)}/builds/${encodeURIComponent(buildId)}/raw-methods`

const exclusionRulesPath = (groupId, appId) =>
  `/groups/${encodeURIComponent(groupId)}/apps/${encodeURIComponent(appId)}/exclusion-rules`

/**
 * All exclusion rules of an app. The backend returns a plain list while
 * openapi.yml documents a paged view, so both shapes are accepted.
 * @returns {Promise<{ namePattern?: string, classnamePattern?: string }[]>}
 */
export async function getRules(groupId, appId) {
  const response = await runCatching(axios.get(exclusionRulesPath(groupId, appId)))
  const data = response.data.data
  return Array.isArray(data) ? data : data?.data ?? []
}

/**
 * Replaces the whole rule set of an app; rules missing from the list are deleted.
 * @param {{ namePattern?: string, classnamePattern?: string }[]} rules
 * @returns {Promise<string>}
 */
export async function saveRules(groupId, appId, rules) {
  const payload = rules.map(({ namePattern, classnamePattern }) => ({
    namePattern: namePattern || null,
    classnamePattern: classnamePattern || null,
  }))
  const response = await runCatching(axios.put(exclusionRulesPath(groupId, appId), payload))
  return response.data.message
}

export async function getTree(groupId, appId, buildId) {
  const response = await runCatching(
    axios.get(`${scopePath(groupId, appId, buildId)}/tree`)
  )
  return response.data.data
}

export async function getMethods(
  groupId,
  appId,
  buildId,
  className,
  page = 1,
  pageSize = 100
) {
  const response = await runCatching(
    axios.get(`${scopePath(groupId, appId, buildId)}/list`, {
      params: { className, page, pageSize },
    })
  )
  return response.data.data
}
