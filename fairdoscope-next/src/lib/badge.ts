import { LOGO_BASE64 } from "./logo-base64";

const BASE = "https://img.shields.io/badge/FAIR%20DO-";
const LOGO = `?logo=data:image/png;base64,${LOGO_BASE64}`;

/** shields.io badge URL for a PID. Dashes are escaped as shields.io expects. */
export function badgeUrl(pid: string): string {
  return `${BASE}${encodeURIComponent(pid).replaceAll("-", "--")}-green${LOGO}`;
}

export function placeholderBadgeUrl(): string {
  return `${BASE}nothing%20selected-orange${LOGO}`;
}

/** Link to the FAIR-DOscope view of a PID, based on the page the app is served from. */
export function pidLink(pid: string, pageUrl: string): string {
  const url = new URL(pageUrl);
  url.search = "";
  url.hash = "";
  url.searchParams.set("pid", pid);
  return url.toString();
}

export type BadgeFormat = "html" | "markdown";

export function badgeSnippet(pid: string, pageUrl: string, format: BadgeFormat): string {
  const target = pidLink(pid, pageUrl);
  const badge = badgeUrl(pid);
  return format === "html"
    ? `<a href='${target}'><img src='${badge}' alt='FAIR DO ${pid}'></a>`
    : `[![FAIRDO](${badge})](${target})`;
}

export function pidComponentSnippet(pid: string): string {
  return [
    "<html>",
    "<head>",
    "<script type='module' src='https://unpkg.com/@kit-data-manager/pid-component'></script>",
    "</head>",
    "<body>",
    `<pid-component value="${pid}"></pid-component>`,
    "</body>",
    "</html>",
  ].join("\n");
}
