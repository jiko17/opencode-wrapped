export const DATA_PLACEHOLDER = '__WRAPPED_DATA__';

/** Inline the wrapped data into the single-file HTML template safely. */
export function injectData(template, wrapped) {
  if (typeof template !== 'string' || !template.includes(DATA_PLACEHOLDER)) {
    throw new Error('Template is missing the data placeholder.');
  }
  const json = JSON.stringify(wrapped)
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return template.replace(DATA_PLACEHOLDER, () => json);
}
