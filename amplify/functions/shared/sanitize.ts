/**
 * Strips HTML tags, script blocks, and control characters from user-authored text.
 * Pure helper shared safely across both AWS Lambdas and browser mock mode.
 */
export function sanitizePlainText(input: string): string {
  const withoutTags = input
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
    .replace(/<[^>]*>/g, '');

  return Array.from(withoutTags)
    .filter((ch) => {
      const code = ch.charCodeAt(0);
      return code === 9 || code === 10 || code === 13 || (code >= 32 && code !== 127);
    })
    .join('')
    .trim();
}
