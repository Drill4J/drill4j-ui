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
import { Form, Select, Switch } from "antd"
import { SMART_COVERAGE_TEST_STATUSES } from "./mock-data"

export function SmartCoverageFields() {
  return (
    <div className="data-collection-settings__coverage">
      <Form.Item
        label="Smart coverage"
        name={["smartCoverage", "enabled"]}
        valuePropName="checked"
        extra="Applies to every app in the group. Turn it off to count coverage from the build alone."
      >
        <Switch />
      </Form.Item>
      <Form.Item noStyle shouldUpdate>
        {({ getFieldValue }) => {
          const enabled = getFieldValue(["smartCoverage", "enabled"]) !== false
          return (
            <>
              <Form.Item
                label="Branches"
                name={["smartCoverage", "branches"]}
                extra="Leave empty for all branches. Masks are allowed, for example main, feature*, fix*. The build's own branch is always included."
              >
                <Select
                  mode="tags"
                  disabled={!enabled}
                  placeholder="All branches"
                  tokenSeparators={[","]}
                  style={{ maxWidth: 480 }}
                />
              </Form.Item>
              <Form.Item
                label="Environments"
                name={["smartCoverage", "environments"]}
                extra="Leave empty to include every environment."
              >
                <Select
                  mode="tags"
                  disabled={!enabled}
                  placeholder="All environments"
                  tokenSeparators={[","]}
                  style={{ maxWidth: 480 }}
                />
              </Form.Item>
              <Form.Item label="Test status" name={["smartCoverage", "testStatuses"]}>
                <Select
                  mode="multiple"
                  disabled={!enabled}
                  options={SMART_COVERAGE_TEST_STATUSES.map((value) => ({ value, label: value }))}
                  style={{ maxWidth: 480 }}
                />
              </Form.Item>
            </>
          )
        }}
      </Form.Item>
    </div>
  )
}
