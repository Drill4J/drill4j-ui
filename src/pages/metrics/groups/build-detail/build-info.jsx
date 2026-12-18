import { useEffect, useState } from "react"
import { EditOutlined, RightOutlined } from "@ant-design/icons"
import { Modal, Skeleton, message as notification } from "antd"
import dayjs from "dayjs"
import { Link, useParams } from "react-router-dom"
import { getTestSessionFilterOptions } from "../../../../modules/metrics/api-metrics"
import { TitleHelpTooltip } from "../../../../components/metrics/title-help-tooltip"

function heartbeatStatus(value) {
  const parsed = dayjs(value)
  if (!value || !parsed.isValid()) {
    return { tone: "grey", label: "No heartbeat" }
  }
  const minutes = dayjs().diff(parsed, "minute")
  if (minutes <= 15) {
    return { tone: "green", label: "Live" }
  }
  if (minutes <= 60 * 24) {
    return { tone: "yellow", label: "Idle" }
  }
  return { tone: "grey", label: "Offline" }
}
function formatWhen(value) {
  if (!value) {
    return "—"
  }
  const parsed = dayjs(value)
  return parsed.isValid() ? parsed.format("MMM D, YYYY · HH:mm") : "—"
}

function LivenessDetails({ lastHeartbeatAt, firstDeploymentAt }) {
  const heartbeatAt = lastHeartbeatAt
  const firstDeployment = firstDeploymentAt
  const pulse = heartbeatStatus(heartbeatAt)

  return (
    <>
      <p><b>{pulse.label}</b></p>
      <p><b>First deployment</b> {formatWhen(firstDeployment)}</p>
      <p><b>Last heartbeat</b> {formatWhen(heartbeatAt)}</p>
    </>
  )
}

export function LivenessStatus({ lastHeartbeatAt, firstDeploymentAt }) {
  const heartbeatAt = lastHeartbeatAt
  const firstDeployment = firstDeploymentAt
  const pulse = heartbeatStatus(heartbeatAt)

  return (
    <TitleHelpTooltip
      placement="bottomLeft"
      title={(
        <LivenessDetails
          lastHeartbeatAt={lastHeartbeatAt}
          firstDeploymentAt={firstDeploymentAt}
        />
      )}
    >
      <span
        className={`build-pulse build-pulse--${pulse.tone}`}
        aria-label={`${pulse.label}. First deployment ${formatWhen(firstDeployment)}. Last heartbeat ${formatWhen(heartbeatAt)}.`}
      >
        <i />
        {pulse.label}
      </span>
    </TitleHelpTooltip>
  )
}

function formatCount(value) {
  if (value == null || value === "" || Number.isNaN(Number(value))) {
    return "—"
  }
  return Number(value).toLocaleString()
}

function filledText(value) {
  const text = value == null ? "" : String(value).trim()
  return text || "—"
}

function filledCount(value, loading) {
  if (loading) {
    return null
  }
  const number = Number(value)
  if (value == null || value === "" || Number.isNaN(number)) {
    return null
  }
  return number
}

function shortCommit(sha) {
  const text = String(sha || "")
  return text.length > 7 ? text.slice(0, 7) : text
}

function InfoRow({ label, children }) {
  return (
    <>
      <dt>{label}</dt>
      <dd>{children}</dd>
    </>
  )
}

function MetricDelta({ delta }) {
  if (!delta) {
    return null
  }
  const added = Number(delta.added) || 0
  const removed = Number(delta.removed) || 0
  if (added === 0 && removed === 0) {
    return null
  }
  return (
    <span className="build-metric__trend">
      {added > 0 ? (
        <span className="build-metric__trend-added">+{formatCount(added)}</span>
      ) : null}
      {removed > 0 ? (
        <span className="build-metric__trend-removed">−{formatCount(removed)}</span>
      ) : null}
    </span>
  )
}

function Metric({ label, value, delta, hint }) {
  const metric = (
    <div className={hint ? "build-metric build-metric--hint" : "build-metric"}>
      <span className="build-metric__value-row">
        <span className="build-metric__value">
          {value == null ? "—" : formatCount(value)}
        </span>
        <MetricDelta delta={delta} />
      </span>
      <span className="build-metric__label">{label}</span>
    </div>
  )

  if (!hint) {
    return metric
  }

  return (
    <TitleHelpTooltip placement="bottomLeft" title={hint}>
      {metric}
    </TitleHelpTooltip>
  )
}

function environmentIds(build) {
  const ids = Array.isArray(build?.appEnvIds) ? build.appEnvIds.filter(Boolean) : []
  return ids
}

export function BuildHeaderIdentity({
  build,
  groupId,
  appId,
  onChange,
  showLiveness = true,
  compact = false,
}) {
  const label = build?.buildId
    || [groupId, appId, build?.buildVersion].filter(Boolean).join(":")

  const title = onChange ? (
    <button
      type="button"
      className={
        compact
          ? "app-quality-gate-header__baseline-id"
          : "milestone-overview__baseline"
      }
      onClick={onChange}
    >
      <span>{label}</span>
      <EditOutlined />
    </button>
  ) : (
    <h2 className={compact ? "app-quality-gate-header__build-id" : "milestone-overview__title"}>
      {label}
    </h2>
  )

  const className = [
    "app-quality-gate-header__entity",
    compact ? "app-quality-gate-header__entity--compact" : "",
    onChange ? "app-quality-gate-header__entity--baseline" : "",
  ]
    .filter(Boolean)
    .join(" ")

  return (
    <div className={className}>
      {title}
      {showLiveness ? (
        <LivenessStatus
          lastHeartbeatAt={build?.lastHeartbeatAt}
          firstDeploymentAt={build?.firstDeploymentAt}
        />
      ) : null}
    </div>
  )
}

export function BuildVersionControl({ build, groupId, appId }) {
  const createdAt = build?.createdAt
  const buildLabel = build?.buildId
    || [groupId, appId ?? build?.appId, build?.buildVersion].filter(Boolean).join(":")

  return (
    <VersionControl
      buildId={buildLabel}
      lastHeartbeatAt={build?.lastHeartbeatAt}
      firstDeploymentAt={build?.firstDeploymentAt}
      createdAt={createdAt}
      commitSha={filledText(build?.commitSha)}
      author={filledText(build?.commitAuthor)}
      branch={filledText(build?.branch)}
      committedAt={build?.committedAt}
      message={filledText(build?.commitMessage)}
    />
  )
}

function VersionControl({
  buildId,
  lastHeartbeatAt,
  firstDeploymentAt,
  createdAt,
  commitSha,
  author,
  branch,
  committedAt,
  message,
}) {
  const [open, setOpen] = useState(false)
  const dateLabel = formatWhen(createdAt)
  const summary = `${dateLabel}, ${shortCommit(commitSha)} by ${author}`

  return (
    <div className="build-vcs">
      <button
        type="button"
        className="build-vcs__bar"
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="build-vcs__summary">{summary}</span>
        <RightOutlined className="build-vcs__chevron" />
      </button>
      <Modal
        className="build-vcs-modal"
        title={(
          <div className="build-vcs-modal__identity">
            <span className="build-vcs-modal__build-id">{buildId || "—"}</span>
            <LivenessStatus
              lastHeartbeatAt={lastHeartbeatAt}
              firstDeploymentAt={firstDeploymentAt}
            />
          </div>
        )}
        open={open}
        onCancel={() => setOpen(false)}
        footer={null}
        destroyOnClose
      >
        <div className="build-vcs-modal__content">
          <dl className="build-info__list build-vcs__body">
            <InfoRow label="Branch">{branch}</InfoRow>
            <InfoRow label="Commit">
              <span className="build-info__sha">{commitSha}</span>
            </InfoRow>
            <InfoRow label="Author">{author}</InfoRow>
            <InfoRow label="Committed">{formatWhen(committedAt)}</InfoRow>
            <InfoRow label="Message">
              <span className="build-info__message">{message}</span>
            </InfoRow>
          </dl>
        </div>
      </Modal>
    </div>
  )
}

export function TestingSummary({ sessionCount, testRunCount, statsLoading }) {
  const { groupId, buildId } = useParams()
  const [testProjectCount, setTestProjectCount] = useState(null)
  const [projectsLoading, setProjectsLoading] = useState(true)

  useEffect(() => {
    if (!groupId || !buildId) {
      setTestProjectCount(null)
      setProjectsLoading(false)
      return undefined
    }

    let cancelled = false
    setProjectsLoading(true)

    getTestSessionFilterOptions({
      groupId,
      buildId,
      field: "testProjectIds",
      page: 1,
      pageSize: 1,
    })
      .then((result) => {
        if (!cancelled) {
          setTestProjectCount(result?.paging?.total ?? 0)
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setTestProjectCount(null)
          notification.error(`Failed to load test project count. ${error.message}`)
        }
      })
      .finally(() => {
        if (!cancelled) {
          setProjectsLoading(false)
        }
      })

    return () => {
      cancelled = true
    }
  }, [buildId, groupId])

  return (
    <section className="build-info-card build-info-card--testing">
      <h3 className="build-info-card__kicker">Tests</h3>
      <div className="build-metrics">
        <Metric
          label="Projects"
          value={filledCount(testProjectCount, projectsLoading)}
        />
        <Metric
          label="Sessions"
          value={filledCount(sessionCount, statsLoading)}
        />
        <Metric
          label="Executions"
          value={filledCount(testRunCount, statsLoading)}
        />
      </div>
    </section>
  )
}

/**
 * Build dossier from fields already returned by build detail, test-session
 * stats, and test-session filter options. Missing values use placeholders.
 */
export function BuildInfo({
  build,
  exclusionsHref,
  sessionCount,
  testRunCount,
  statsLoading,
}) {
  if (!build) {
    return (
      <section className="build-report-section">
        <Skeleton active paragraph={{ rows: 4 }} />
      </section>
    )
  }

  const environments = environmentIds(build)
  const environmentCount = Array.isArray(build.appEnvIds) ? environments.length : null
  const deploymentCount = filledCount(build.deploymentCount, false)
  const packageCount = filledCount(build.totalPackages, false)

  return (
    <section className="build-report-section">
      <div className="build-info">
        <article className="build-info-card">
          <div className="build-info-card__title-row">
            <h3 className="build-info-card__kicker">Code</h3>
            {exclusionsHref ? (
              <Link className="build-scan__rules" to={exclusionsHref}>
                <EditOutlined />
                Exclusion rules
              </Link>
            ) : null}
          </div>
          <div className="build-metrics build-metrics--scan">
            <Metric label="Packages" value={packageCount} />
            <Metric label="Classes" value={build.totalClasses} />
            <Metric label="Methods" value={build.totalMethods} />
          </div>
        </article>

        <section className="build-info-card">
          <h3 className="build-info-card__kicker">Deployments</h3>
          <div className="build-metrics">
            <Metric
              label="Environments"
              value={environmentCount}
              hint={(
                <ul>
                  {environments.map((id) => (
                    <li key={id}>{id}</li>
                  ))}
                </ul>
              )}
            />
            <Metric
              label="Deployments"
              value={deploymentCount}
              hint={(
                <LivenessDetails
                  lastHeartbeatAt={build.lastHeartbeatAt}
                  firstDeploymentAt={build.firstDeploymentAt}
                />
              )}
            />
          </div>
        </section>

        <TestingSummary
          sessionCount={sessionCount}
          testRunCount={testRunCount}
          statsLoading={statsLoading}
        />
      </div>
    </section>
  )
}
