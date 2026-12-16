/// <reference types="node" />

interface BuildOptions {
  readonly transform?: { readonly define?: Readonly<Record<string, string>> };
}

/**
 * Dev mode outputs ESM for HMR, which leaves `import.meta.env` in the bundle, and Hermes cannot
 * parse it. Release builds strip it on their own.
 */
export default function stripImportMetaEnv(context: { readonly mode: string }) {
  return {
    name: "t3-strip-import-meta-env",
    options(options: BuildOptions) {
      return {
        ...options,
        transform: {
          ...options.transform,
          define: {
            ...options.transform?.define,
            ...(context.mode === "development" ? { "import.meta.env": "undefined" } : {}),
            __NOLU_RELAY_URL__: JSON.stringify(process.env.NOLU_RELAY_URL ?? ""),
            __NOLU_CLERK_KEY__: JSON.stringify(process.env.NOLU_CLERK_PUBLISHABLE_KEY ?? ""),
          },
        },
      };
    },
  };
}
