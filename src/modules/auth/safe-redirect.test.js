import { safeRedirectPath } from "./safe-redirect"

const origin = "https://app.example"

const safe = (value, fallback = "/") => safeRedirectPath(value, fallback, origin)

test("keeps same-origin paths, including query and hash", () => {
  expect(safe("/metrics")).toBe("/metrics")
  expect(safe("/metrics?tab=1#coverage")).toBe("/metrics?tab=1#coverage")
  expect(safe("https://app.example/groups/1")).toBe("/groups/1")
  expect(safe("/")).toBe("/")
})

test("rejects off-site and protocol-relative redirects", () => {
  expect(safe("https://evil.example")).toBe("/")
  expect(safe("https://evil.example/phish")).toBe("/")
  expect(safe("//evil.example")).toBe("/")
  expect(safe("///evil.example")).toBe("/")
  expect(safe("\\\\evil.example")).toBe("/")
  expect(safe("/\\evil.example")).toBe("/")
  expect(safe("https://app.example.evil.example")).toBe("/")
  expect(safe("javascript:alert(1)")).toBe("/")
  expect(safe("http://app.example/metrics")).toBe("/")
})

test("rejects paths the URL parser rewrites into a protocol-relative URL", () => {
  expect(safe("/.//evil.example")).toBe("/")
  expect(safe("https://app.example//evil.example")).toBe("/")
})

test("keeps a same-origin path that contains a double slash later", () => {
  expect(safe("/foo//bar")).toBe("/foo//bar")
})

test("drops userinfo and returns only the path", () => {
  expect(safe("https://evil.example@app.example/secret")).toBe("/secret")
})

test("uses the fallback for empty values", () => {
  expect(safe(null, "/metrics")).toBe("/metrics")
  expect(safe("   ", "/metrics")).toBe("/metrics")
  expect(safe("", "/metrics")).toBe("/metrics")
})
