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
import { DiffOutlined } from "@ant-design/icons"
import { UiTipBanner } from "../../../../components/ui-tips/ui-tip-banner"

function MockComparisonVisual() {
  return (
    <svg
      width="120"
      height="72"
      viewBox="0 0 120 72"
      aria-hidden="true"
      focusable="false"
    >
      <rect
        x="10"
        y="14"
        width="40"
        height="44"
        rx="8"
        fill="#eaf4fc"
        stroke="#cfe4fb"
        strokeWidth="2"
      />
      <rect x="18" y="24" width="24" height="6" rx="2" fill="#2f8eea" />
      <rect x="18" y="36" width="18" height="6" rx="2" fill="#87BCEC" />
      <rect x="18" y="48" width="12" height="6" rx="2" fill="#cfe4fb" />

      <text
        x="60"
        y="42"
        textAnchor="middle"
        fill="#2f8eea"
        fontSize="11"
        fontFamily="Figtree, Segoe UI, sans-serif"
        fontWeight="600"
      >
        vs
      </text>

      <rect
        x="70"
        y="14"
        width="40"
        height="44"
        rx="8"
        fill="#f5f8fb"
        stroke="#d3dee8"
        strokeWidth="2"
      />
      <rect x="78" y="24" width="24" height="6" rx="2" fill="#8aa0b2" />
      <rect x="78" y="36" width="18" height="6" rx="2" fill="#cfe4fb" />
      <rect x="78" y="48" width="12" height="6" rx="2" fill="#eaf4fc" />
    </svg>
  )
}

/**
 * On-page tip for the Impact → Changes tab.
 */
export function BuildChangesTipBanner() {
  return (
    <UiTipBanner
      tipId="buildComparisonChanges"
      title="Changes: what differs from the baseline"
      description="Methods added, modified, or deleted since the baseline, and how much of that new code is covered."
      icon={<DiffOutlined />}
      visual={<MockComparisonVisual />}
      dismissAriaLabel="Dismiss changes tip"
      style={{ marginTop: 16, marginBottom: 16 }}
    />
  )
}

function MockImpactedTestsVisual() {
  return (
    <svg
      width="120"
      height="72"
      viewBox="0 0 120 72"
      aria-hidden="true"
      focusable="false"
    >
      <rect x="16" y="12" width="88" height="14" rx="4" fill="#2f8eea" />
      <rect x="16" y="32" width="88" height="14" rx="4" fill="#87BCEC" />
      <rect x="16" y="52" width="88" height="10" rx="4" fill="#eaf4fc" stroke="#cfe4fb" />
    </svg>
  )
}

/**
 * On-page tip for the Impact → Impacted Tests tab.
 */
export function BuildImpactedTestsTipBanner() {
  return (
    <UiTipBanner
      tipId="buildComparisonImpactedTests"
      title="Impacted tests: what to run before shipping"
      description="Tests most likely to break because they exercise methods that changed since the baseline."
      icon={<DiffOutlined />}
      visual={<MockImpactedTestsVisual />}
      dismissAriaLabel="Dismiss impacted tests tip"
      style={{ marginTop: 16, marginBottom: 16 }}
    />
  )
}
