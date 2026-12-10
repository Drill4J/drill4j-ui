import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { BrowserRouter } from "react-router-dom"
import SignIn from "./index"

jest.mock("../../../modules/auth/api-auth", () => ({
  signIn: jest.fn(async () => {}),
}))

beforeAll(() => {
  Object.defineProperty(window, "matchMedia", {
    writable: true,
    value: (query) => ({
      matches: false,
      media: query,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  })
})

const renderSignIn = (search) => {
  window.history.pushState({}, "", `/sign-in${search}`)
  render(
    <BrowserRouter>
      <SignIn
        isSimpleAuthEnabled
        isSignUpEnabled={false}
        isOAuth2Enabled={false}
      />
    </BrowserRouter>
  )
}

const submit = async () => {
  await userEvent.type(screen.getByPlaceholderText("Username"), "alice")
  await userEvent.type(screen.getByPlaceholderText("Password"), "secret")
  await userEvent.click(screen.getByRole("button", { name: "Sign in" }))
}

afterEach(() => {
  window.history.pushState({}, "", "/")
})

test("after sign-in an off-site redirect stays on this origin", async () => {
  renderSignIn("?redirect=https://evil.example/phish")
  await submit()
  await waitFor(() => {
    expect(window.location.origin).toBe("http://localhost")
    expect(window.location.pathname).toBe("/")
  })
})

test("after sign-in a same-origin redirect is preserved", async () => {
  renderSignIn("?redirect=%2Fmetrics%3Ftab%3D1")
  await submit()
  await waitFor(() => {
    expect(window.location.pathname).toBe("/metrics")
    expect(window.location.search).toBe("?tab=1")
  })
})
