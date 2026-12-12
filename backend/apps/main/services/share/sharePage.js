// backend/apps/main/services/share/sharePage.js
//
// The small HTML page behind a share link (/s/:type/:id). WhatsApp, Facebook,
// Telegram... read its Open Graph tags to draw the preview card (photo,
// title, price); a person who opens the link is sent at once to the real page
// of the application.

const escapeHtml = (value) =>
    String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const clip = (value, max) => {
    const text = String(value ?? "").replace(/\s+/g, " ").trim();
    return text.length > max ? `${text.slice(0, max - 1).trimEnd()}…` : text;
};

/** Absolute address of a photo: kept when it is already a URL, else on the API's own host. */
export function absoluteUrl(path, origin) {
    if (!path) return "";
    if (/^https?:\/\//i.test(path)) return path;
    return `${String(origin).replace(/\/$/, "")}/${String(path).replace(/^\//, "")}`;
}

/** The page. Pure: card = { title, description, image, url, lang, siteName, buttonLabel }. */
export function buildSharePage(card) {
    const title = clip(card.title, 90);
    const description = clip(card.description, 200);
    const dir = card.lang === "ar" ? "rtl" : "ltr";
    const url = escapeHtml(card.url);
    const image = card.image
        ? `<meta property="og:image" content="${escapeHtml(card.image)}">
<meta property="og:image:alt" content="${escapeHtml(title)}">
<meta name="twitter:image" content="${escapeHtml(card.image)}">`
        : "";

    return `<!DOCTYPE html>
<html lang="${escapeHtml(card.lang || "fr")}" dir="${dir}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title)}</title>
<meta name="description" content="${escapeHtml(description)}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${escapeHtml(card.siteName || "MultiServices")}">
<meta property="og:title" content="${escapeHtml(title)}">
<meta property="og:description" content="${escapeHtml(description)}">
<meta property="og:url" content="${escapeHtml(card.shareUrl || card.url)}">
${image}
<meta name="twitter:card" content="${card.image ? "summary_large_image" : "summary"}">
<meta name="twitter:title" content="${escapeHtml(title)}">
<meta name="twitter:description" content="${escapeHtml(description)}">
<meta http-equiv="refresh" content="0; url=${url}">
<link rel="canonical" href="${url}">
<style>body{font-family:system-ui,sans-serif;display:grid;place-items:center;min-height:90vh;margin:0;color:#0f172a}a{color:#2563eb;font-weight:600}</style>
</head>
<body>
<p><a href="${url}">${escapeHtml(card.buttonLabel || title)}</a></p>
<script>location.replace(${JSON.stringify(String(card.url ?? "")).replace(/</g, "\\u003c")});</script>
</body>
</html>`;
}
