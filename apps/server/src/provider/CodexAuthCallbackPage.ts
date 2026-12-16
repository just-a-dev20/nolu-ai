import { providerAuthReturnUrl } from "@t3tools/shared/providerAuthReturnUrl";

export const codexAuthReturnUrl = providerAuthReturnUrl;

const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/gu,
    (character) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[character]!,
  );

export function codexAuthCallbackPage(
  success: boolean,
  returnUrl: string | undefined,
  nonce: string,
) {
  const destination = codexAuthReturnUrl(returnUrl);
  const title = success ? "You're signed in" : "Sign-in couldn't finish";
  const description = success
    ? destination
      ? "Returning to Nolu AI. You're ready to continue."
      : "Return to Nolu AI to continue. You can close this tab."
    : "Return to Nolu AI and try signing in again.";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark"><title>${escapeHtml(title)} · Nolu AI</title>
${success && destination ? `<meta http-equiv="refresh" content="1;url=${escapeHtml(destination)}">` : ""}
<style>
:root{font-family:ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;color:#251d30;background:#faf8fc;color-scheme:light dark}
*{box-sizing:border-box}body{margin:0;min-height:100svh;display:grid;place-items:center;padding:24px}
main{width:100%;max-width:440px;background:#fff;border:1px solid #e2daeb;border-radius:28px;padding:32px}
.brand{font-size:18px;letter-spacing:-.5px;margin-bottom:36px;color:#615769}.brand strong{color:#251d30}
.status{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;background:#f1edf6;color:${success ? "#136946" : "#b32940"};margin-bottom:20px}
h1{font-size:24px;font-weight:600;letter-spacing:-.7px;line-height:1.25;margin:0 0 12px}p{font-size:15px;line-height:1.6;color:#615769;margin:0}
a{display:inline-flex;align-items:center;justify-content:center;margin-top:28px;padding:12px 20px;border-radius:9999px;background:#7134b8;color:#fff;font-size:14px;font-weight:500;text-decoration:none}a:focus-visible{outline:3px solid #7134b8;outline-offset:2px}
@media(prefers-color-scheme:dark){:root{color:#f7f1ff;background:#18151f}main{background:#241e2e;border-color:#443a51}.brand,p{color:#c7bcd3}.brand strong{color:#f7f1ff}.status{background:#100e16;color:${success ? "#78dfad" : "#ff96a1"}}a{background:#d6b4ff;color:#321451}a:focus-visible{outline-color:#d6b4ff}}
</style></head><body><main><div class="brand"><strong>Nolu</strong> AI</div>
<div class="status" aria-hidden="true"><svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${success ? '<path d="m5 12 4 4L19 6"/>' : '<path d="m6 6 12 12M6 18 18 6"/>'}</svg></div>
<h1>${escapeHtml(title)}</h1><p>${description}</p>
${destination ? `<a href="${escapeHtml(destination)}">Return to Nolu AI</a>` : ""}
</main><script nonce="${escapeHtml(nonce)}">history.replaceState(null,"","/auth/callback");</script></body></html>`;
}
