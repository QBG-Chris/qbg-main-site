import "server-only";
import nodemailer from "nodemailer";
import { SITE_NAME } from "@/lib/seo";

/** What a mail server could read as more than one address, or as part of a header, is left out. */
const singleAddress = /^[^\s@,;<>"]+@[a-z0-9.-]+\.[a-z]{2,}$/i;
export const isEmailAddress = (value: unknown): value is string =>
  typeof value === "string" && value.length <= 254 && singleAddress.test(value);

/**
 * Sends an email to one address. Throws unless the mail server accepts it. `fromName` is shown in
 * place of QBG's name, which the sign-in emails have too, and answers go to `replyTo`.
 */
export async function sendEmail({ to, subject, text, html, fromName = SITE_NAME, replyTo }:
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
    from: { name: fromName, address: CONTACT_FROM_EMAIL.replace(/^.*<([^<>]+)>\s*$/, "$1") },
    to: { name: "", address: to }, subject, text, html,
    ...(replyTo && { replyTo: { name: fromName, address: replyTo } }),
  });
  if (!result.accepted.length) throw new Error("Message rejected.");
}

/**
 * People name themselves, their clients and their organizations, so keep a name from putting a link
 * or a long message in an email that QBG sends.
 */
export function safeName(name: string) {
  const plain = name.replace(/[\p{C}\s]+/gu, " ").replace(/([.:/@\\])(?=\S)/g, "$1 ").trim();
  return [...plain].slice(0, 60).join("");
}
