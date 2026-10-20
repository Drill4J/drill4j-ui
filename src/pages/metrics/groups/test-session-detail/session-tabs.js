export const TEST_SESSION_TABS = [
  { key: "files", label: "Test files", path: "" },
  { key: "coverage", label: "Coverage", path: "coverage" },
]

export function resolveTestSessionTab(pathname) {
  const segments = String(pathname || "").split("/").filter(Boolean)
  const sessionsIndex = segments.lastIndexOf("test-sessions")
  const suffix = sessionsIndex === -1 ? "" : segments.slice(sessionsIndex + 2).join("/")
  if (suffix === "builds") {
    return "coverage"
  }
  return TEST_SESSION_TABS.find((tab) => tab.path === suffix)?.key ?? "files"
}

export function testSessionTabPath(pathname, tabKey) {
  const segments = String(pathname || "").split("/").filter(Boolean)
  const sessionsIndex = segments.lastIndexOf("test-sessions")
  const rootSegments = sessionsIndex === -1
    ? segments
    : segments.slice(0, sessionsIndex + 2)
  const tab = TEST_SESSION_TABS.find((item) => item.key === tabKey)
  if (tab?.path) {
    rootSegments.push(tab.path)
  }
  return `/${rootSegments.join("/")}`
}
