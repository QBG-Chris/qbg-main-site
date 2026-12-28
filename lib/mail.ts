import "server-only";
import nodemailer from "nodemailer";

/** What a mail server could read as more than one address, or as part of a header, is left out. */
const singleAddress = /^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
export const isEmailAddress = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 254 && singleAddress.test(value);

/**
 * Sends an email to one address. Throws unless the mail server accepts it. `fromName` is shown in
 * place of the site's name, and answers go to `replyTo`.
 */
export async function sendEmail({ to, subject, text, html, fromName, replyTo }:
  Record<"to" | "subject" | "text" | "html", string> & { fromName?: string; replyTo?: string }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, CONTACT_FROM_EMAIL } = process.env;
  const port = Number(SMTP_PORT);
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS || !CONTACT_FROM_EMAIL ||
      !Number.isInteger(port) || port < 1 || port > 65535) throw new Error("SMTP unavailable.");
  if (!isEmailAddress(to) || (replyTo && !isEmailAddress(replyTo))) throw new Error("Unsupported address.");

  const transport = nodemailer.createTransport({
    host: SMTP_HOST, port, secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
    connectionTimeout: 10000, greetingTimeout: 10000, socketTimeout: 15000,
  });
  const result = await transport.sendMail({
    // The setting is an address, or a name with the address in angle brackets.
    from: fromName ? { name: fromName, address: CONTACT_FROM_EMAIL.replace(/^.*<([^<>]+)>\s*$/, "$1") } : CONTACT_FROM_EMAIL,
    to: { name: "", address: to }, subject, text, html,
    ...(replyTo && { replyTo: { name: fromName ?? "", address: replyTo } }),
  });
  if (!result.accepted.length) throw new Error("Message rejected.");
}

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);

/**
 * People name themselves, their clients and their organizations, so keep a name from putting a link
 * or a long message in an email that QBG sends.
 */
export function safeName(name: string) {
  const plain = name.replace(/[\p{C}\s]+/gu, " ").replace(/([.:/@\\])(?=\S)/g, "$1 ").trim();
  return [...plain].slice(0, 60).join("");
}

/**
 * The QBG email design: a heading, a paragraph, one button if there's something to open, and a
 * closing note, all given as plain text. `brand` is who it's from, when that isn't QBG.
 */
export function emailHtml(
  content: Record<"heading" | "body" | "note", string> &
    ({ button: string; href: string } | { button?: undefined; href?: undefined }) & { brand?: string },
) {
  const { heading, body, button, href, note, brand = "QUANTUM BEAUTY GROUP" } = Object.fromEntries(
    Object.entries(content).map(([part, text]) => [part, escapeHtml(text)]),
  ) as Record<string, string | undefined>;
  return `<div style="padding:32px 16px;background:#fff4f6;font:16px/1.6 Arial,sans-serif;color:#291b26">
      <div style="max-width:480px;margin:auto;padding:32px;background:#fff;border-radius:18px">
        <strong style="color:#b51c65;letter-spacing:2px;font-size:12px">${brand}</strong>
        <h1 style="font-size:26px;line-height:1.2">${heading}</h1>
        <p>${body}</p>
        ${button ? `<a href="${href}" style="display:inline-block;background:#b51c65;color:white;border-radius:10px;padding:12px 22px;text-decoration:none;font-weight:bold">${button}</a>` : ""}
        <p style="font-size:14px;color:#685761">${note}</p>
      </div></div>`;
}
