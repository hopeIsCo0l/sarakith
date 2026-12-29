/**
 * Corrects known misspellings in category and product names before they are
 * shown. The stored names and slugs are left as they are, so links keep
 * working until the names are fixed in the admin panel.
 */
export function displayName(name: string): string {
  const fixed = name
    .trim()
    .replace(/\binvertor(s?)\b/gi, (word, plural) => matchCase(word, `inverter${plural}`))
    .replace(/\bcontroler(s?)\b/gi, (word, plural) => matchCase(word, `controller${plural}`))
    .replace(/\bmonocrystiline\b/gi, (word) => matchCase(word, 'monocrystalline'));
  return fixed.charAt(0).toUpperCase() + fixed.slice(1);
}

function matchCase(original: string, replacement: string): string {
  return original.charAt(0) === original.charAt(0).toUpperCase()
    ? replacement.charAt(0).toUpperCase() + replacement.slice(1)
    : replacement;
}
