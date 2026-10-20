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
import { useEffect, useRef } from "react"
import { useLocation } from "react-router-dom"

/**
 * Scrolls and briefly highlights `ref` when navigation state asks for `focusKey`.
 * Pass `enabled` when several sections share one node and only one is active.
 *
 * @param {string} focusKey
 * @param {import("react").RefObject<HTMLElement | null>} ref
 * @param {boolean} [enabled]
 */
export function useSectionFocus(focusKey, ref, enabled = true) {
  const location = useLocation()
  const focus = location.state?.focus
  const focusNonce = location.state?.focusNonce

  useEffect(() => {
    if (!enabled || focus !== focusKey) {
      return undefined
    }
    let highlightTimer
    let pollTimer
    let cancelled = false

    const tryFocus = () => {
      if (cancelled) {
        return
      }
      const node = ref.current
      if (!node) {
        pollTimer = window.setTimeout(tryFocus, 80)
        return
      }
      node.scrollIntoView({ behavior: "smooth", block: "start" })
      node.classList.remove("build-section-highlight")
      void node.offsetWidth
      node.classList.add("build-section-highlight")
      highlightTimer = window.setTimeout(() => {
        node.classList.remove("build-section-highlight")
      }, 2200)
    }

    tryFocus()
    return () => {
      cancelled = true
      window.clearTimeout(pollTimer)
      window.clearTimeout(highlightTimer)
      ref.current?.classList.remove("build-section-highlight")
    }
  }, [enabled, focus, focusKey, focusNonce, ref])
}

/** @param {string} focusKey */
export function useSectionFocusRef(focusKey) {
  const ref = useRef(null)
  useSectionFocus(focusKey, ref, true)
  return ref
}
