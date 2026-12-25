/** Text that a person has typed, safe to put between tags and into attributes. */
export const escape = (text: string): string => text.replace(/[&"'<>]/g, (letter) => `&#${letter.charCodeAt(0)};`);
