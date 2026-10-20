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
import { Skeleton } from "antd"
import "./build-tab-skeleton.css"

/**
 * Tall placeholder so switching build-report tabs does not collapse the page.
 *
 * @param {{ kind?: "table" | "code" }} props
 */
export function BuildTabSkeleton({ kind = "table" }) {
  const code = kind === "code"
  return (
    <div
      className={`build-tab-skeleton${code ? " build-tab-skeleton--code" : ""}`}
      aria-busy="true"
      aria-live="polite"
    >
      {code ? (
        <div className="build-tab-skeleton__map">
          <Skeleton.Node active />
        </div>
      ) : null}
      <Skeleton active title={{ width: code ? 180 : 240 }} paragraph={{ rows: 6 }} />
      <Skeleton active title={false} paragraph={{ rows: code ? 8 : 12 }} />
    </div>
  )
}
