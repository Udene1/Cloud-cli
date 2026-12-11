/**
 * Redact common credentials before MCP results are returned to an AI client
 * or recorded by the calling workspace.
 *
 * This is defence in depth, not a guarantee against deliberate encoding or
 * exfiltration. Do not treat approval-gated shell execution as a secret vault.
 */
const SECRET_PATTERNS: RegExp[] = [
  /\bgh[pousr]_[A-Za-z0-9]{20,}\b/g,
  /\bgithub_pat_[A-Za-z0-9_]{20,}\b/g,
  /\bxox[baprs]-[A-Za-z0-9-]{10,}\b/g,
  /\bsk_(?:live|test)_[A-Za-z0-9]{16,}\b/g,
  /\bAIza[0-9A-Za-z_-]{30,}\b/g,
  /\bAKIA[0-9A-Z]{16}\b/g,
  /\bBearer\s+[A-Za-z0-9._~+\/-]{20,}/gi,
  /\bpostgres(?:ql)?:\/\/[^\s/@:]+:[^\s/@]+@[^\s]+/gi,
  /\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  /((?:[A-Z0-9]+[_-])*(?:API[_-]?KEY|KEY|TOKEN|SECRET|PASSWORD|PASSWD|CREDENTIALS?|(?:DATABASE|POSTGRES|NEON)(?:[_-][A-Z0-9]+)*[_-]?URL)\s*[:=]\s*)("[^"]*"|'[^']*'|[^\s,;]+)/gi,
];

export function redactSensitiveText(value: string): string {
  let output = value;
  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, (match, prefix: string | undefined) =>
      prefix ? prefix + "[REDACTED]" : "[REDACTED]"
    );
  }
  return output;
}
