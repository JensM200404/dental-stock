import { Resend } from "resend";

// Created on first use: the Resend constructor throws without an API key, which used to
// crash the whole server at startup when RESEND_API_KEY was unset.
let resend: Resend | null = null;

type Lang = "en" | "nl";

/** Escape text for safe insertion into the email HTML (names are user input). */
function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const copy = {
  en: {
    subject: "You're invited to DentalStock",
    greeting: (name: string) => `Hi ${name},`,
    body: "An account has been created for you on DentalStock. Choose your own password to activate it.",
    emailLabel: "Your login email",
    cta: "Choose my password",
    expiry: (hours: number) => `This link works once and expires in ${hours} hours. If it has expired, ask an admin to send a new invite.`,
    ignore: "Didn't expect this email? You can ignore it; nothing happens until the link is used.",
  },
  nl: {
    subject: "Je bent uitgenodigd voor DentalStock",
    greeting: (name: string) => `Hallo ${name},`,
    body: "Er is een account voor je aangemaakt op DentalStock. Kies je eigen wachtwoord om het te activeren.",
    emailLabel: "Je e-mailadres om in te loggen",
    cta: "Mijn wachtwoord kiezen",
    expiry: (hours: number) => `Deze link werkt één keer en verloopt na ${hours} uur. Verlopen? Vraag een beheerder om een nieuwe uitnodiging.`,
    ignore: "Had je deze e-mail niet verwacht? Dan kun je hem negeren; er gebeurt niets zolang de link niet gebruikt wordt.",
  },
};

/**
 * Send the "choose your password" invite. Returns true only if the email was accepted
 * by Resend; the caller then knows whether the admin needs the link shown instead.
 */
export async function sendInviteEmail({
  to,
  firstName,
  link,
  expiresInHours,
  lang = "en",
}: {
  to: string;
  firstName: string;
  link: string;
  expiresInHours: number;
  lang?: Lang;
}): Promise<boolean> {
  if (!process.env.RESEND_API_KEY) {
    console.warn("RESEND_API_KEY not set — invite email not sent");
    return false;
  }

  resend ??= new Resend(process.env.RESEND_API_KEY);
  const c = copy[lang] ?? copy.en;

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM ?? "onboarding@resend.dev",
      to,
      subject: c.subject,
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          </head>
          <body style="margin:0;padding:0;background:#F3EEE3;font-family:Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
              <tr>
                <td align="center">
                  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#FFFEFB;border-radius:16px;border:1px solid #E4DCCB;overflow:hidden;">
                    <tr>
                      <td style="background:#0C2B28;padding:28px 32px;text-align:center;">
                        <span style="font-size:22px;font-weight:600;color:#ffffff;letter-spacing:-0.5px;">DentalStock</span>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:32px;">
                        <p style="margin:0 0 8px;font-size:20px;font-weight:600;color:#0C2B28;">${esc(c.greeting(firstName))}</p>
                        <p style="margin:0 0 24px;font-size:15px;color:#615A4B;line-height:1.6;">${esc(c.body)}</p>

                        <p style="margin:0;font-size:11px;font-weight:600;color:#857C68;text-transform:uppercase;letter-spacing:0.5px;">${esc(c.emailLabel)}</p>
                        <p style="margin:4px 0 24px;font-size:15px;color:#0C2B28;font-weight:600;">${esc(to)}</p>

                        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                          <tr>
                            <td align="center">
                              <a href="${esc(link)}" style="display:inline-block;background:#0E7D60;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;padding:12px 32px;border-radius:10px;">
                                ${esc(c.cta)}
                              </a>
                            </td>
                          </tr>
                        </table>

                        <p style="margin:0 0 8px;font-size:13px;color:#857C68;line-height:1.6;">${esc(c.expiry(expiresInHours))}</p>
                        <p style="margin:0;font-size:13px;color:#AEA48E;line-height:1.6;">${esc(c.ignore)}</p>
                      </td>
                    </tr>
                    <tr>
                      <td style="padding:16px 32px;border-top:1px solid #F1ECE0;text-align:center;">
                        <p style="margin:0;font-size:12px;color:#AEA48E;">DentalStock · Inventory Management</p>
                      </td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
          </body>
        </html>
      `,
    });

    if (error) {
      console.error("Failed to send invite email", error, to);
      return false;
    }
    console.log("Invite email sent", to, data?.id);
    return true;
  } catch (err) {
    console.error("Invite email exception", String(err), to);
    return false;
  }
}
