import { describe, expect, it } from "vitest"
import { appPath, clientRootUrl, operatorUrl, resolveEntry } from "../src/lib/route.ts"

const root = { search: "", hash: "", base: "/" }
const pages = { search: "", hash: "", base: "/Customer-quote-builder-/" }

describe("client and operator routes", () => {
  it("keeps the site root on the client quote", () => {
    expect(resolveEntry({ ...root, pathname: "/" })).toBe("client")
    expect(resolveEntry({ ...pages, pathname: "/Customer-quote-builder-/" })).toBe("client")
    expect(resolveEntry({ ...pages, pathname: "/Customer-quote-builder-" })).toBe("client")
  })

  it("opens the operator view on /pro, including the GitHub Pages base path", () => {
    expect(resolveEntry({ ...root, pathname: "/pro" })).toBe("operator")
    expect(resolveEntry({ ...root, pathname: "/pro/" })).toBe("operator")
    expect(resolveEntry({ ...pages, pathname: "/Customer-quote-builder-/pro" })).toBe("operator")
    expect(resolveEntry({ ...pages, pathname: "/Customer-quote-builder-/pro/" })).toBe("operator")
    expect(appPath("/Customer-quote-builder-/pro", "/Customer-quote-builder-/")).toBe("/pro")
  })

  it("accepts the query and hash fallbacks", () => {
    expect(resolveEntry({ pathname: "/", search: "?view=pro", hash: "", base: "/" })).toBe("operator")
    expect(resolveEntry({ pathname: "/", search: "?pro=1", hash: "", base: "/" })).toBe("operator")
    expect(resolveEntry({ pathname: "/", search: "", hash: "#/pro", base: "/" })).toBe("operator")
    expect(resolveEntry({ pathname: "/Customer-quote-builder-/", search: "", hash: "#pro", base: "/Customer-quote-builder-/" })).toBe(
      "operator",
    )
  })

  it("builds the client link from the current origin and app base", () => {
    expect(clientRootUrl("https://quotes.example", "/")).toBe("https://quotes.example/")
    expect(clientRootUrl("https://ted.example", "/Customer-quote-builder-/")).toBe("https://ted.example/Customer-quote-builder-/")
    expect(operatorUrl("https://quotes.example", "/")).toBe("https://quotes.example/pro")
    expect(operatorUrl("https://ted.example", "/Customer-quote-builder-/")).toBe("https://ted.example/Customer-quote-builder-/pro")
  })
})
