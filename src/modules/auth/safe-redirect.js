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

/**
 * Same-origin path safe to pass to react-router navigate.
 * Absolute and protocol-relative values are rejected: history.pushState throws
 * for those URLs and then assigns window.location, which is an open redirect.
 * "/.//host" is also rejected because the URL parser rewrites it to "//host".
 */
export function safeRedirectPath(value, fallback = "/", base = window.location.origin) {
  if (typeof value !== "string") return fallback
  const trimmed = value.trim()
  if (!trimmed) return fallback

  let url
  try {
    url = new URL(trimmed, base)
  } catch {
    return fallback
  }

  if (url.origin !== base) return fallback

  const path = `${url.pathname}${url.search}${url.hash}`
  if (!path.startsWith("/") || path.startsWith("//") || /[\r\n\t\\]/.test(path)) {
    return fallback
  }
  return path
}
