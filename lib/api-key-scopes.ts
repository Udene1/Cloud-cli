export const API_KEY_SCOPES = ["mcp", "agent", "full"] as const;
export type ApiKeyScope = (typeof API_KEY_SCOPES)[number];

export function isApiKeyScope(value: unknown): value is ApiKeyScope {
  return typeof value === "string" && (API_KEY_SCOPES as readonly string[]).includes(value);
}

export function scopeAllows(granted: ApiKeyScope, required: Exclude<ApiKeyScope, "full">): boolean {
  return granted === "full" || granted === required;
}
