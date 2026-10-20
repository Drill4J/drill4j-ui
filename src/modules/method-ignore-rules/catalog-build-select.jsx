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
import { Button, Modal, Skeleton, Table } from "antd"
import {
  BuildHeaderIdentity,
  BuildVersionControl,
} from "../../pages/metrics/groups/build-detail/build-info"
import "../../pages/metrics/groups/release-tracks/release-tracks.css"
import "../../pages/metrics/groups/build-detail/build-detail-layout.css"
import "./catalog-build-select.css"

/**
 * @param {{
 *   builds: object[],
 *   selectedBuildId?: string,
 *   onSelect: (build: { buildId: string, buildVersion?: string, branch?: string }) => void,
 *   loading?: boolean,
 *   page: number,
 *   pageSize: number,
 *   total: number,
 *   onPageChange: (page: number) => void,
 * }} props
 */
export function CatalogBuildTable({
  builds,
  selectedBuildId,
  onSelect,
  loading,
  page,
  pageSize,
  total,
  onPageChange,
}) {
  const columns = [
    {
      title: "Build ID",
      dataIndex: "buildId",
      key: "buildId",
    },
    {
      title: "Version",
      dataIndex: "buildVersion",
      key: "buildVersion",
      render: (value) => value ?? "—",
    },
    {
      title: "Branch",
      dataIndex: "branch",
      key: "branch",
      render: (value) => value ?? "—",
    },
  ]

  return (
    <Table
      size="small"
      rowKey="buildId"
      loading={loading}
      columns={columns}
      dataSource={builds}
      pagination={{
        current: page,
        pageSize,
        total,
        onChange: onPageChange,
        showSizeChanger: false,
      }}
      rowSelection={{
        type: "radio",
        selectedRowKeys: selectedBuildId ? [selectedBuildId] : [],
        onChange: (_keys, rows) => {
          if (rows[0]) {
            onSelect(rows[0])
          }
        },
      }}
      onRow={(record) => ({
        onClick: () => onSelect(record),
        style: { cursor: "pointer" },
      })}
    />
  )
}

/**
 * @param {{
 *   open: boolean,
 *   onClose: () => void,
 *   builds: object[],
 *   selectedBuildId?: string,
 *   onSelect: (build: { buildId: string, buildVersion?: string, branch?: string }) => void,
 *   loading?: boolean,
 *   page: number,
 *   pageSize: number,
 *   total: number,
 *   onPageChange: (page: number) => void,
 * }} props
 */
export function CatalogBuildPickerDialog({
  open,
  onClose,
  builds,
  selectedBuildId,
  onSelect,
  loading,
  page,
  pageSize,
  total,
  onPageChange,
}) {
  return (
    <Modal
      title="Select build"
      open={open}
      onCancel={onClose}
      footer={null}
      width={720}
      destroyOnClose
    >
      <CatalogBuildTable
        builds={builds}
        selectedBuildId={selectedBuildId}
        loading={loading}
        page={page}
        pageSize={pageSize}
        total={total}
        onPageChange={onPageChange}
        onSelect={(build) => {
          onSelect(build)
          onClose()
        }}
      />
    </Modal>
  )
}

/**
 * Selected-build card in the same style as the current build on the build
 * report header (id, liveness, version-control summary), with Change / Clear.
 *
 * @param {{
 *   groupId: string,
 *   appId: string,
 *   build?: object | null,
 *   loading?: boolean,
 *   onOpenPicker: () => void,
 *   onClear: () => void,
 *   emptyEyebrow?: string,
 *   emptyTitle?: string,
 *   emptyHint?: string,
 * }} props
 */
export function CatalogBuildFilter({
  groupId,
  appId,
  build,
  loading = false,
  onOpenPicker,
  onClear,
  emptyEyebrow = "Preview build",
  emptyTitle = "Select a build",
  emptyHint = "Preview how exclusion rules apply to methods in a build",
}) {
  const buildId = build?.buildId
  const hasBuild = Boolean(buildId)

  if (loading) {
    return (
      <div className="catalog-build-filter">
        <Skeleton active title={{ width: "40%" }} paragraph={{ rows: 1 }} />
      </div>
    )
  }

  if (!hasBuild) {
    return (
      <div className="catalog-build-filter">
        <button
          type="button"
          className="catalog-build-filter__empty"
          onClick={onOpenPicker}
        >
          <span className="catalog-build-filter__eyebrow">{emptyEyebrow}</span>
          <span className="catalog-build-filter__empty-title">{emptyTitle}</span>
          <span className="catalog-build-filter__empty-hint">{emptyHint}</span>
        </button>
      </div>
    )
  }

  return (
    <div className="catalog-build-filter catalog-build-filter--selected">
      <div className="catalog-build-filter__actions">
        <Button type="link" size="small" onClick={onOpenPicker}>
          Change
        </Button>
        <Button type="link" size="small" onClick={onClear}>
          Clear
        </Button>
      </div>
      <div className="catalog-build-filter__build-widget">
        <BuildHeaderIdentity build={build} groupId={groupId} appId={appId} />
        <BuildVersionControl build={build} groupId={groupId} appId={appId} />
      </div>
    </div>
  )
}
