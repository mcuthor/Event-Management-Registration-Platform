import nodemailer from "nodemailer";

export const escapeHtml = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");

type Params = {
  to: string;
  name: string;
  eventTitle: string;
  when: string;
  where: string;
  ticket: string;
  code: string;
  confirmationUrl: string;
};

/** Returns true if the email was handed to the SMTP server. Never throws: a mail problem must not undo a registration. */
export async function sendRegistrationEmail(p: Params): Promise<boolean> {
  const host = process.env.SMTP_HOST;
  if (!host) {
    console.log(`[email not configured] Would send confirmation ${p.code} to ${p.to}`);
    return false;
  }
  try {
    const transporter = nodemailer.createTransport({
      host,
      port: Number(process.env.SMTP_PORT ?? 587),
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    const text = [
      `Hi ${p.name},`,
      ``,
      `You're registered for ${p.eventTitle}.`,
      `Registration ID: ${p.code}`,
      `Ticket: ${p.ticket}`,
      `When: ${p.when}`,
      `Where: ${p.where}`,
      ``,
      `Your confirmation page: ${p.confirmationUrl}`,
    ].join("\n");
    const html = `
      <div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;color:#1c2430">
        <h2 style="margin-bottom:4px">You're registered</h2>
        <p style="margin-top:0">${escapeHtml(p.eventTitle)}</p>
        <p style="font-size:22px;font-weight:700;letter-spacing:1px;background:#d9efec;padding:12px 16px;border-radius:8px">${escapeHtml(p.code)}</p>
        <p><strong>Name:</strong> ${escapeHtml(p.name)}<br>
        <strong>Ticket:</strong> ${escapeHtml(p.ticket)}<br>
        <strong>When:</strong> ${escapeHtml(p.when)}<br>
        <strong>Where:</strong> ${escapeHtml(p.where)}</p>
        <p><a href="${escapeHtml(p.confirmationUrl)}">View your confirmation</a></p>
      </div>`;
    await transporter.sendMail({
      from: process.env.EMAIL_FROM ?? "EventHub <no-reply@example.com>",
      to: p.to,
      subject: `You're registered: ${p.eventTitle.replace(/[\r\n]+/g, " ")}`,
      text,
      html,
    });
    return true;
  } catch (e) {
    console.error("confirmation email failed", e);
    return false;
  }
}
