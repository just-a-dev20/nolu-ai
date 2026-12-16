export type LoopbackAuthorizationStage = "dev" | "nightly" | "latest";

declare const __T3CODE_BUILD_CHANNEL__: "nightly" | "latest" | undefined;

function resolveLoopbackAuthorizationStage(): LoopbackAuthorizationStage {
  return typeof __T3CODE_BUILD_CHANNEL__ === "undefined" ? "dev" : __T3CODE_BUILD_CHANNEL__;
}

const stageBrands = {
  dev: "Nolu AI (Dev)",
  nightly: "Nolu AI (Nightly)",
  latest: "Nolu AI",
} as const satisfies Record<LoopbackAuthorizationStage, string>;

export function renderLoopbackAuthorizationCompleteHtml(
  stage: LoopbackAuthorizationStage = resolveLoopbackAuthorizationStage(),
): string {
  const stageBrand = stageBrands[stage];

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <meta name="color-scheme" content="light dark" />
    <title>Nolu Connect authorization complete</title>
    <style>
      :root {
        color-scheme: light dark;
        font-family: ui-sans-serif, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
        background: #faf8fc;
        color: #251d30;
      }
      * { box-sizing: border-box; }
      body {
        min-height: 100vh;
        margin: 0;
        display: grid;
        place-items: center;
        padding: 32px 16px;
      }
      main {
        width: min(100%, 576px);
        overflow: hidden;
        border: 1px solid #e2daeb;
        border-radius: 28px;
        background: #ffffff;
      }
      .stage { padding: 20px 32px; background: #7134b8; color: #ffffff; }
      .brand { margin: 0; font-size: 15px; font-weight: 700; }
      .content { padding: 30px 32px 34px; }
      .eyebrow {
        margin: 0 0 8px;
        color: #7134b8;
        font-size: 13px;
        font-weight: 600;
      }
      h1 { margin: 0; font-size: clamp(26px, 5vw, 34px); line-height: 1.12; letter-spacing: -0.035em; }
      .description { margin: 12px 0 0; color: #615769; font-size: 15px; line-height: 1.6; }
      @media (prefers-color-scheme: dark) {
        :root { background: #18151f; color: #f7f1ff; }
        main { border-color: #443a51; background: #241e2e; }
        .eyebrow { color: #d6b4ff; }
        .description { color: #c7bcd3; }
      }
    </style>
  </head>
  <body>
    <main>
      <header class="stage" data-stage="${stage}">
        <p class="brand">${stageBrand}</p>
      </header>
      <section class="content">
        <p class="eyebrow">Browser authorization complete</p>
        <h1>You're connected</h1>
        <p class="description">Return to your terminal to finish setting up Nolu Connect. You can close this window.</p>
      </section>
    </main>
  </body>
</html>`;
}
