export function clipText(value: unknown, maxLength: number): string {
  if (typeof value !== "string") return "";
  return value.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "").slice(0, maxLength);
}

export function errorMessage(error: unknown, maxLength = 1000): string {
  if (error instanceof Error) return clipText(error.message, maxLength) || "Unknown error";
  return clipText(String(error), maxLength) || "Unknown error";
}
