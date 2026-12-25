/** Copies text, and says whether it worked: browsers refuse without focus or permission. */
export async function copyText(text: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(text); return true; } catch { return false; }
}
