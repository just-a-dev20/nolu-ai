import { afterEach, expect, it, vi } from "vite-plus/test";

// Keep config parsing independent of local env files and build credentials.
vi.mock("../../scripts/lib/public-config.ts", () => ({
  // The config assigns this onto process.env, which would turn undefined into a string.
  loadRepoEnv: () =>
    Object.fromEntries(
      ["APP_VARIANT", "T3CODE_HOSTED_APP_URL"].flatMap((name) =>
        process.env[name] === undefined ? [] : [[name, process.env[name]]],
      ),
    ),
}));

afterEach(() => {
  vi.unstubAllEnvs();
});

async function loadConfig(variant: string | undefined) {
  vi.resetModules();
  vi.stubEnv("APP_VARIANT", variant);
  return (await import("./app.config.ts")).default;
}

it.each(["prod"])("rejects APP_VARIANT=%j before selecting production IDs", async (value) => {
  await expect(loadConfig(value)).rejects.toThrow(
    "APP_VARIANT must be development, preview, or production.",
  );
});

it.each([
  [undefined, "ai.nolu.mobile"],
  ["production", "ai.nolu.mobile"],
])("keeps the iOS and Android identifiers for APP_VARIANT=%j", async (value, identifier) => {
  const config = await loadConfig(value);
  expect(config.ios?.bundleIdentifier).toBe(identifier);
  expect(config.android?.package).toBe(identifier);
});

it("claims thread links only for the hosted app the build names", async () => {
  vi.stubEnv("T3CODE_HOSTED_APP_URL", undefined);
  const unhosted = await loadConfig("production");
  expect(unhosted.ios?.associatedDomains).toEqual([]);

  vi.stubEnv("T3CODE_HOSTED_APP_URL", "https://app.example.com");
  const hosted = await loadConfig("production");
  expect(hosted.ios?.associatedDomains).toContain("applinks:app.example.com");
  expect(hosted.android?.intentFilters?.[0]?.data).toEqual([
    { scheme: "https", host: "app.example.com", pathPrefix: "/threads/" },
  ]);
});
