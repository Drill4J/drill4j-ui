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
import { Button, Form, Tooltip, Typography, message } from "antd"
import useAuth from "../../../../modules/auth/hooks/use-auth-hook"
import { getGroupSmartCoverage, saveGroupSmartCoverage } from "./mock-data"
import { SmartCoverageFields } from "./smart-coverage-fields"
import "./data-collection-settings.css"

const { Title, Paragraph } = Typography

const ADMIN_REQUIRED = "ADMIN role is required"

export function DataCollectionSettingsPage() {
  const { isAdmin } = useAuth()
  const [form] = Form.useForm()
  const disabled = !isAdmin

  const onFinish = (values) => {
    saveGroupSmartCoverage(values.smartCoverage)
    message.success("Data collection settings saved")
  }

  const formNode = (
    <Form
      form={form}
      layout="vertical"
      disabled={disabled}
      initialValues={{ smartCoverage: getGroupSmartCoverage() }}
      onFinish={onFinish}
      style={{ maxWidth: 640 }}
    >
      <SmartCoverageFields />
      <Form.Item>
        <Button type="primary" htmlType="submit">
          Save
        </Button>
      </Form.Item>
    </Form>
  )

  return (
    <div className="data-collection-settings">
      <div>
        <Title level={5} className="data-collection-settings__section-title">
          Smart coverage aggregation
        </Title>
        <Paragraph type="secondary" className="data-collection-settings__hint">
          These filters apply to every app and release track in the group when Smart Coverage is
          calculated.
        </Paragraph>
      </div>
      {disabled ? (
        <Tooltip title={ADMIN_REQUIRED}>
          <div style={{ display: "inline-block", maxWidth: 640, width: "100%" }}>{formNode}</div>
        </Tooltip>
      ) : (
        formNode
      )}
    </div>
  )
}
