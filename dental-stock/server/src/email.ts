import { Resend } from "resend";
import { logger } from "./logger.js";

const resend = new Resend(process.env.RESEND_API_KEY);

export async function sendWelcomeEmail({
  to,
  firstName,
  email,
  temporaryPassword,
}: {
  to: string;
  firstName: string;
  email: string;
  temporaryPassword: string;
}) {
  if (!process.env.RESEND_API_KEY) {
    logger.warn("RESEND_API_KEY not set — skipping welcome email");
    return;
  }

  const appUrl = process.env.CLIENT_URL ?? "http://localhost";

  try {
    const { data, error } = await resend.emails.send({
      from: process.env.EMAIL_FROM ?? "onboarding@resend.dev",
      to,
      subject: "Your DentalStock account has been created",
      html: `
        <!DOCTYPE html>
        <html>
          <head>
            <meta charset="utf-8" />
            <meta name="viewport" content="width=device-width, initial-scale=1.0" />
          </head>
          <body style="margin:0;padding:0;background:#f8fafc;font-family:'DM Sans',Arial,sans-serif;">
            <table width="100%" cellpadding="0" cellspacing="0" style="padding:40px 16px;">
              <tr>
                <td align="center">
                  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;overflow:hidden;">
                    
                    <!-- Header -->
                    <tr>
                      <td style="background:#0ea5e9;padding:32px;text-align:center;">
                        <div style="display:inline-flex;align-items:center;gap:10px;">
                          <span style="font-size:22px;font-weight:600;color:#ffffff;letter-spacing:-0.5px;">DentalStock</span>
                        </div>
                      </td>
                    </tr>

                    <!-- Body -->
                    <tr>
                      <td style="padding:32px;">
                        <p style="margin:0 0 8px;font-size:20px;font-weight:600;color:#0f172a;">Hi ${firstName},</p>
                        <p style="margin:0 0 24px;font-size:15px;color:#64748b;line-height:1.6;">
                          Your account for DentalStock has been created. You can log in with the credentials below.
                        </p>

                        <!-- Credentials box -->
                        <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;margin-bottom:24px;">
                          <tr>
                            <td style="padding:20px;">
                              <table width="100%" cellpadding="0" cellspacing="0">
                                <tr>
                                  <td style="padding-bottom:12px;border-bottom:1px solid #e2e8f0;">
                                    <p style="margin:0;font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">Email</p>
                                    <p style="margin:4px 0 0;font-size:15px;color:#0f172a;font-weight:500;">${email}</p>
                                  </td>
                                </tr>
                                <tr>
                                  <td style="padding-top:12px;">
                                    <p style="margin:0;font-size:11px;font-weight:600;color:#94a3b8;text-transform:uppercase;letter-spacing:0.5px;">Temporary password</p>
                                    <p style="margin:4px 0 0;font-size:15px;color:#0f172a;font-weight:500;font-family:monospace;">${temporaryPassword}</p>
                                  </td>
                                </tr>
                              </table>
                            </td>
                          </tr>
                        </table>

                        <!-- CTA -->
                        <table width="100%" cellpadding="0" cellspacing="0" style="margin-bottom:24px;">
                          <tr>
                            <td align="center">
                              <a href="${appUrl}" style="display:inline-block;background:#0ea5e9;color:#ffffff;font-size:15px;font-weight:600;text-decoration:none;padding:12px 32px;border-radius:10px;">
                                Log in to DentalStock
                              </a>
                            </td>
                          </tr>
                        </table>

                        <p style="margin:0;font-size:13px;color:#94a3b8;line-height:1.6;">
                          For security, please change your password after your first login via your profile page.
                        </p>
                      </td>
                    </tr>

                    <!-- Footer -->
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
      logger.error("Failed to send welcome email", { error: JSON.stringify(error), to });
    } else {
      logger.info("Welcome email sent", { to, id: data?.id });
    }
  } catch (err) {
    logger.error("Email send exception", { error: String(err), to });
  }
}
