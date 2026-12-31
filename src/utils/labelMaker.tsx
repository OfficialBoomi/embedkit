/**
 * Converts a Boomi-style field name into a human-readable label.
 *
 * This function:
 * - Strips leading `@` characters
 * - Removes preceding path segments before `/`
 * - Turns underscores and hyphens into spaces (`private_certificate` becomes `Private Certificate`)
 * - Adds spaces between camelCase, PascalCase, all-caps acronyms, and numbers
 * - Capitalizes the first letter of each word
 *
 * A label set in the plugin config (`form[<formName>][<fieldId>].label`) still takes
 * precedence over this default.
 *
 * @param {string} label - The original Boomi-style field name.
 * @return {string} The formatted, human-readable label.
 */
export default function labelMaker(label: string): string {
  try {
    const raw = label.split('/').pop()?.replace(/^@/, '') || label;
    const spaced = raw
      .replace(/[_-]+/g, ' ')
      .replace(/([a-z])([A-Z])/g, '$1 $2')
      .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
      .replace(/([0-9])([a-zA-Z])/g, '$1 $2')
      .replace(/([a-zA-Z])([0-9])/g, '$1 $2');

    const result = spaced
      .split(' ')
      .filter(Boolean)
      .map(word => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');

    return result || label;

  } catch (err) {
    console.error('labelMaker error:', err);
    return label;
  }
}
