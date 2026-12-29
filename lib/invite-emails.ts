/** How many people can be invited at once. It's also how many invitations someone can email in a day. */
export const MOST_INVITES = 20;

/** The addresses someone typed or pasted, separated by commas, spaces or lines. Each one counts once. */
export const parseEmails = (text: string) =>
  [...new Set(text.toLowerCase().split(/[\s,;]+/).filter(Boolean))];
