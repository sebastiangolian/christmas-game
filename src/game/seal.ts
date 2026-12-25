/** Messengers cut long links and people edit them. This tells a whole one from a damaged one; it is no secret. */
const checksum = (text: string): string => {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
};

/** A text for the part of an address behind the `#`. Browsers do not send it to the server. */
export const seal = (key: string, text: string): string => `${key}${text}.${checksum(text)}`;

/** The text and whether it is whole, or null when the address has no such part. */
export const unseal = (key: string, hash: string): { text: string; given: string | undefined; whole: boolean } | null => {
  const link = hash.replace(/^#/, '');
  if (!link.startsWith(key)) return null;
  const [text = '', given] = link.slice(key.length).split(/\.(?=[^.]*$)/);
  return { text, given, whole: checksum(text) === given };
};
