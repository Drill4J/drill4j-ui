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

/** Browser-local treemap coverage palette. Affects all coverage treemaps. */
export const TREEMAP_COLORBLIND_MODE_KEY = "preferences.treemapColorblindMode"

export const TREEMAP_COLORBLIND_MODE_CHANGE_EVENT = "drill4j:treemap-colorblind-mode"

export const TREEMAP_COLORBLIND_MODES = {
  DEFAULT: "DEFAULT",
  COLORBLIND_DEUTAN: "COLORBLIND_DEUTAN",
  COLORBLIND_TRITAN: "COLORBLIND_TRITAN",
}

export const TREEMAP_COLORBLIND_MODE_OPTIONS = [
  { value: TREEMAP_COLORBLIND_MODES.DEFAULT, label: "None (default)" },
  { value: TREEMAP_COLORBLIND_MODES.COLORBLIND_DEUTAN, label: "Green-Red" },
  { value: TREEMAP_COLORBLIND_MODES.COLORBLIND_TRITAN, label: "Blue-Yellow" },
]

function isValidMode(value) {
  return Object.values(TREEMAP_COLORBLIND_MODES).includes(value)
}

export function getTreemapColorblindMode() {
  try {
    const value = localStorage.getItem(TREEMAP_COLORBLIND_MODE_KEY)
    return isValidMode(value) ? value : TREEMAP_COLORBLIND_MODES.DEFAULT
  } catch {
    return TREEMAP_COLORBLIND_MODES.DEFAULT
  }
}

export function setTreemapColorblindMode(mode) {
  const next = isValidMode(mode) ? mode : TREEMAP_COLORBLIND_MODES.DEFAULT
  try {
    localStorage.setItem(TREEMAP_COLORBLIND_MODE_KEY, next)
  } catch {
    // Ignore quota / private-mode failures; in-memory listeners still update.
  }
  window.dispatchEvent(
    new CustomEvent(TREEMAP_COLORBLIND_MODE_CHANGE_EVENT, { detail: next })
  )
  return next
}

/** Reactive treemap palette preference shared across all treemap instances. */
export function useTreemapColorblindMode() {
  const [mode, setMode] = useState(getTreemapColorblindMode)

  useEffect(() => {
    const syncFromStorage = () => setMode(getTreemapColorblindMode())
    const syncFromEvent = (event) => {
      setMode(isValidMode(event.detail) ? event.detail : getTreemapColorblindMode())
    }
    window.addEventListener("storage", syncFromStorage)
    window.addEventListener(TREEMAP_COLORBLIND_MODE_CHANGE_EVENT, syncFromEvent)
    return () => {
      window.removeEventListener("storage", syncFromStorage)
      window.removeEventListener(TREEMAP_COLORBLIND_MODE_CHANGE_EVENT, syncFromEvent)
    }
  }, [])

  return mode
}
