export const SIDEBAR_COOKIE = "sidebar_collapsed";

export function isSidebarCollapsed(cookieValue: string | undefined): boolean {
  return cookieValue === "1";
}
