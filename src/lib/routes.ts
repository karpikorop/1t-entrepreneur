export function homePathFor(role: string | null | undefined): "/admin" | "/app" {
  return role === "admin" ? "/admin" : "/app";
}
