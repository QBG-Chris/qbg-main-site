import "server-only";

/**
 * The design of every email this site sends. It's the one the BlendIQ sign-in emails have, which are
 * in the app's supabase/templates, so change them together.
 *
 * Mail apps only take tables and inline styles. The style blocks add what some of them can do on top:
 * BlendIQ's font, phone sizes and dark colors.
 */

/** Pictures always come from the live site, whichever copy of it sends the email. */
const IMAGES = "https://quantumbeautygroup.com/email";

/**
 * The header pictures, in public/email as `<name>-light.jpg` and `<name>-dark.jpg`. The stripes are
 * the picture's own background, and show until it loads or if it's blocked: two colors in turn, for
 * each theme, and how wide each stripe is in percent.
 */
const ART = {
  team_invite: { light: ["#2f5bea", "#ffb27d"], dark: ["#3a63e8", "#ff9a5c"], stripes: [9, 1, 4, 5, 4, 1, 18, 1, 4, 5, 4, 1, 18, 1, 4, 5, 4, 1, 10] },
  team_role: { light: ["#ff6b3d", "#c9b8ff"], dark: ["#e2562b", "#7a5fd6"], stripes: [10, 2, 10, 4, 10, 6, 10, 8, 10, 10, 10, 10] },
  book_share: { light: ["#0fa58c", "#ffa3cb"], dark: ["#0c7a69", "#e57aa8"], stripes: [6, 6, 6, 6, 6, 6, 6, 6, 4, 6, 6, 6, 6, 6, 6, 6, 6] },
  salon_plan: { light: ["#6b4de6", "#d6f26b"], dark: ["#7a5cf5", "#c6e852"], stripes: [30, 2, 8, 4, 6, 6, 4, 8, 2, 30] },
  salon_portal: { light: ["#b51c65", "#ffc2d6"], dark: ["#a81a5e", "#f0a3c0"], stripes: [10, 10, 10, 10, 10, 10, 10, 10, 10, 10] },
  visit_booked: { light: ["#0fa58c", "#ffb27d"], dark: ["#0c7a69", "#ffa066"], stripes: [11, 3, 12, 3, 12, 3, 12, 3, 12, 3, 12, 3, 11] },
  visit_moved: { light: ["#2f5bea", "#ffa3cb"], dark: ["#3f68f0", "#e57aa8"], stripes: [20, 4, 16, 6, 12, 8, 8, 10, 4, 12] },
  visit_canceled: { light: ["#a9a1c2", "#e9e4f2"], dark: ["#413c50", "#78708c"], stripes: [34, 2, 28, 2, 34] },
} as const;

export type EmailArt = keyof typeof ART;

function gradient(colors: readonly string[], stripes: readonly number[]) {
  let from = 0;
  return `linear-gradient(90deg, ${stripes.map((width, index) => `${colors[index % 2]} ${from}% ${(from += width)}%`).join(", ")})`;
}

// The neutral colors are the BlendIQ app's.
const FONT = "'Segoe UI', Helvetica, Arial, sans-serif";
const INK = "#211f25";
const MUTED = "#68646f";
const LINE = "#e6e3e9";

const escapeHtml = (text: string) => text.replace(/[&<>"']/g, (character) => `&#${character.charCodeAt(0)};`);
const lines = (text: string) => escapeHtml(text).replace(/\r?\n/g, "<br>");

/** Mail apps switch to dark in two ways. Outlook marks what it changed instead of using the media query. */
function darkStyles(art?: EmailArt) {
  const backgrounds = { canvas: "#131215", card: "#1e1d21", panel: "#29272d", btn: "#faf9fb" };
  const colors = { ink: "#faf9fb", muted: "#b9b6c0", "btn-link": INK };
  const rules = (background: string, color: string) => [
    ...Object.entries(backgrounds).map(([name, value]) => `${background}.${name} { background-color: ${value} !important; }`),
    ...Object.entries(colors).map(([name, value]) => `${color}.${name} { color: ${value} !important; }`),
    `${color}.line { border-color: #353339 !important; }`,
  ].join("\n    ");
  return `<style>
    @media (prefers-color-scheme: dark) {
    ${rules("", "")}
    ${art ? `.art { background-image: ${gradient(ART[art].dark, ART[art].stripes)} !important; }` : ""}
    }
  </style>
  <style>
    ${rules("[data-ogsb] ", "[data-ogsc] ")}
  </style>`;
}

/** Who an email is from: us, or a stylist, whose name then stands where ours would. */
type Sender = "BlendIQ" | "Quantum Beauty Group" | { stylist: string };

function brand(sender: Sender) {
  const name = typeof sender === "string" ? sender : sender.stylist;
  const mark = typeof sender === "string"
    ? `<td width="36" valign="middle" style="width: 36px; font-size: 0; line-height: 0;"><img src="${IMAGES}/${sender === "BlendIQ" ? "auth/blendiq-icon.png" : "qbg-icon.png"}" width="36" height="36" alt="" style="display: block; border: 0;"></td>`
    : `<td class="t btn btn-link" width="36" height="36" align="center" valign="middle" bgcolor="${INK}" style="width: 36px; height: 36px; border-radius: 9px; background-color: ${INK}; font-family: ${FONT}; font-size: 17px; font-weight: 700; line-height: 36px; color: #ffffff;">${escapeHtml([...name][0]?.toUpperCase() ?? "")}</td>`;
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  ${mark}
                  <td class="t ink" valign="middle" style="padding: 0 0 0 10px; font-family: ${FONT}; font-size: 20px; font-weight: 700; line-height: 1.2; letter-spacing: -0.3px; color: ${INK};">${escapeHtml(name)}</td>
                </tr>
              </table>`;
}

const footer = (sender: Sender) =>
  sender === "BlendIQ" ? "Sent by Quantum Beauty Group, the team behind BlendIQ."
    : sender === "Quantum Beauty Group" ? "Sent by the Quantum Beauty Group website."
      : `Sent through BlendIQ, which ${sender.stylist} uses to run their book.`;

const paragraph = (text: string, space: number) => `<tr>
                <td class="t ink" style="padding: 0 0 ${space}px; font-family: ${FONT}; font-size: 17px; line-height: 1.55; color: ${INK}; word-break: break-word; overflow-wrap: anywhere;">${lines(text)}</td>
              </tr>`;

function panel(rows: readonly (readonly [string, string])[], space: number) {
  const row = ([label, value]: readonly [string, string], index: number) => {
    const border = index < rows.length - 1 ? ` border-bottom: 1px solid ${LINE};` : "";
    return `<tr>
                      <td class="t muted line" width="88" valign="top" style="width: 88px; padding: 14px 10px 14px 18px; font-family: ${FONT}; font-size: 15px; line-height: 1.45; color: ${MUTED};${border}">${escapeHtml(label)}</td>
                      <td class="t ink line" valign="top" style="padding: 14px 18px 14px 0; font-family: ${FONT}; font-size: 15px; font-weight: 600; line-height: 1.45; color: ${INK}; word-break: break-word; overflow-wrap: anywhere;${border}">${escapeHtml(value)}</td>
                    </tr>`;
  };
  return `<tr>
                <td style="padding: 0 0 ${space}px;">
                  <table role="presentation" class="panel" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f7f6f8" style="background-color: #f7f6f8; border-radius: 12px;">
                    ${rows.map(row).join("\n                    ")}
                  </table>
                </td>
              </tr>`;
}

const buttonLink = (label: string, href: string) => `<tr>
                <td style="padding: 0 0 32px;">
                  <table role="presentation" class="full" cellpadding="0" cellspacing="0" border="0">
                    <tr>
                      <td class="btn" align="center" bgcolor="${INK}" style="border-radius: 12px; background-color: ${INK}; mso-padding-alt: 16px 28px;">
                        <a class="t btn btn-link" href="${escapeHtml(href)}" style="display: inline-block; padding: 16px 28px; font-family: ${FONT}; font-size: 16px; font-weight: 600; line-height: 1.25; text-align: center; text-decoration: none; color: #ffffff; background-color: ${INK}; border-radius: 12px; mso-padding-alt: 0;">${escapeHtml(label)}</a>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>`;

function header(art: EmailArt) {
  const { light, stripes } = ART[art];
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td class="art" height="132" bgcolor="${light[0]}" style="height: 132px; border-radius: 20px 20px 0 0; background-color: ${light[0]}; background-image: ${gradient(light, stripes)}; font-size: 0; line-height: 0;"><picture><source media="(prefers-color-scheme: dark)" srcset="${IMAGES}/${art}-dark.jpg"><img class="hero" src="${IMAGES}/${art}-light.jpg" width="520" height="260" alt="" style="display: block; border: 0; border-radius: 20px 20px 0 0;"></picture></td>
              </tr>
            </table>`;
}

/**
 * Everything is given as plain text. `preview` is what an inbox shows after the subject, `rows` are
 * facts to find at a glance, and `note` is the small print under the line.
 */
export function emailHtml({ from = "BlendIQ", art, preview, heading, body, rows = [], button, href, note }: {
  from?: Sender;
  art?: EmailArt;
  preview: string;
  heading: string;
  body: string;
  rows?: readonly (readonly [label: string, value: string])[];
  note: string;
} & ({ button: string; href: string } | { button?: undefined; href?: undefined })) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light dark">
  <meta name="supported-color-schemes" content="light dark">
  <title>${escapeHtml(heading)}</title>
  <style>
    :root { color-scheme: light dark; supported-color-schemes: light dark; }
    a[x-apple-data-detectors] { color: inherit !important; text-decoration: none !important; }
  </style>
  <style>
    @media screen {
      .wrap { width: 100% !important; max-width: 520px !important; }
      .hero { width: 100% !important; height: auto !important; }
      .t { font-family: 'Avenir Next', Avenir, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif !important; }
    }
  </style>
  <style>
    @media screen and (max-width: 480px) {
      .pad { padding: 28px 22px 26px !important; }
      .headline { font-size: 28px !important; }
      .full { width: 100% !important; }
      .btn-link { display: block !important; }
      td.btn-link { display: table-cell !important; }
    }
  </style>
  ${darkStyles(art)}
</head>
<body class="canvas" style="margin: 0; padding: 0; background-color: #f1eff4;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0; mso-hide: all;">${escapeHtml(preview)}</div>
  <table role="presentation" class="canvas" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1eff4" style="background-color: #f1eff4;">
    <tr>
      <td align="center" style="padding: 28px 16px 36px;">
        <table role="presentation" class="wrap" width="520" cellpadding="0" cellspacing="0" border="0">
          <tr>
            <td style="padding: 0 4px 16px;">
              ${brand(from)}
            </td>
          </tr>
          <tr>
            <td class="card" bgcolor="#ffffff" style="background-color: #ffffff; border-radius: 20px;">
            ${art ? header(art) : ""}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td class="pad" style="padding: 36px 36px 32px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">
              <tr>
                <td style="padding: 0 0 14px;">
                  <h1 class="t ink headline" style="margin: 0; font-family: ${FONT}; font-size: 34px; font-weight: 700; line-height: 1.12; letter-spacing: -0.8px; color: ${INK}; word-break: break-word; overflow-wrap: anywhere;">${escapeHtml(heading)}</h1>
                </td>
              </tr>
              ${paragraph(body, rows.length ? 20 : button ? 28 : 32)}
              ${rows.length ? panel(rows, button ? 28 : 32) : ""}
              ${button ? buttonLink(button, href) : ""}
              <tr>
                <td class="t muted line" style="padding: 20px 0 0; border-top: 1px solid ${LINE}; font-family: ${FONT}; font-size: 14px; line-height: 1.55; color: ${MUTED};">${escapeHtml(note)}</td>
              </tr>
            </table>
                </td>
              </tr>
            </table>
            </td>
          </tr>
          <tr>
            <td class="t muted" style="padding: 20px 4px 0; font-family: ${FONT}; font-size: 13px; line-height: 1.5; color: ${MUTED};">${escapeHtml(footer(from))}</td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
