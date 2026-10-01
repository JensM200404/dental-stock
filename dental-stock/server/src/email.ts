import { Resend } from "resend";

// Created on first use: the Resend constructor throws without an API key, which used to
// crash the whole server at startup when RESEND_API_KEY was unset.
let resend: Resend | null = null;

type Lang = "en" | "nl";

const copy = {
  en: {
    subject: "Your DentalStock account has been created",
    greeting: (name: string) => `Hi ${name},`,
    body: "Your account for DentalStock has been created. You can log in with the credentials below.",
    emailLabel: "Email",
    passwordLabel: "Temporary password",
    cta: "Log in to DentalStock",
    footer:
      "For security, please change your password after your first login via your profile page.",
  },
  nl: {
    subject: "Je DentalStock account is aangemaakt",
    greeting: (name: string) => `Hallo ${name},`,
    body: "Je account voor DentalStock is aangemaakt. Je kunt inloggen met de onderstaande gegevens.",
    emailLabel: "E-mailadres",
    passwordLabel: "Tijdelijk wachtwoord",
    cta: "Inloggen bij DentalStock",
    footer: "Wijzig je wachtwoord na je eerste inlog via je profielpagina.",
  },
};

export async function sendWelcomeEmail({
  to,
  firstName,
  email,
  temporaryPassword,
  lang = "en",
}: {
  to: string;
  firstName: string;
  email: string;
  temporaryPassword: string;
  lang?: Lang;
}) {
  if (!process.env.RESEND_API_KEY) {
    console.warn("RESEND_API_KEY not set — skipping welcome email");
    return;
  }

  resend ??= new Resend(process.env.RESEND_API_KEY);
  const appUrl = process.env.CLIENT_URL ?? "http://localhost";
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
          <body style="margin:0;padding:0;background:#f8fafc;font-family:Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
              <tr>
                <td align="center">
                  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">

                    <tr>
                      <td style="background:#0ea5e9;padding:32px;text-align:center;">
                        <span style="font-size:22px;font-weight:600;color:#ffffff;letter-spacing:-0.5px;">DentalStock</span>
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:32px;">
                        <p style="margin:0 0 8px;font-size:20px;font-weight:600;color:#0f172a;">${c.greeting(firstName)}</p>
                        <p style="margin:0 0 24px;font-size:15px;color:#64748b;line-height:1.6;">${c.body}</p>

                        <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:24px;">
                          <tr>
                            <td style="padding:20px;">
                              <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                  <td style="padding-bottom:12px;border-bottom:1px solid #e2e8f0;">
                                    <p style="margin:0;font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">${c.emailLabel}</p>
                                    <p style="margin:4px 0 0;font-size:15px;color:#0f172a;font-weight:500;">${email}</p>
                                  </td>
                                </tr>
                                <tr>
                                  <td style="padding-top:12px;">
                                    <p style="margin:0;font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">${c.passwordLabel}</p>
                                    <p style="margin:4px 0 0;font-size:15px;color:#0f172a;font-weight:500;font-family:monospace;">${temporaryPassword}</p>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                        </table>

                        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                          <tr>
                            <td align="center">
                              <a href="${appUrl}" style="display:inline-block;background:#0ea5e9;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;padding:12px 32px;border-radius:10px;">
                                ${c.cta}
                              </a>
                            </td>
                          </tr>
                        </table>

                        <p style="margin:0;font-size:13px;color:#94a3b8;line-height:1.6;">${c.footer}</p>
                      </td>
                    </tr>

                    <tr>
                      <td style="padding:16px 32px;border-top:1px solid #f1f5f9;text-align:center;">
                        <p style="margin:0;font-size:12px;color:#cbd5e1;">DentalStock · Inventory Management</p>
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
      console.error("Failed to send welcome email", error, to);
    } else {
      console.log("Welcome email sent", to, data?.id);
    }
  } catch (err) {
    console.error("Email send exception", String(err), to);
  }
}
