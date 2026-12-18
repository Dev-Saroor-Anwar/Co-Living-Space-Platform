import { OTP_TTL_MINUTES } from "../utils/otp.js";

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

// Sends the sign-up verification code through Brevo's transactional email API.
// Without BREVO_API_KEY (local development) the code is printed to the API
// terminal instead, so sign-up can be tested without an email account.
export async function sendVerificationCode({ to, name, code }) {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("BREVO_API_KEY is not set; cannot send verification email");
    }
    console.log(`[mail:dev] Verification code for ${to}: ${code} (set BREVO_API_KEY to send real email)`);
    return { delivered: false };
  }

  const senderEmail = process.env.MAIL_FROM_EMAIL;
  if (!senderEmail) {
    throw new Error("MAIL_FROM_EMAIL is not set; Brevo needs a verified sender address");
  }

  const appName = process.env.MAIL_FROM_NAME || "CoLiving";
  const textContent =
    `Hi ${name},\n\nYour ${appName} verification code is ${code}.\n` +
    `It expires in ${OTP_TTL_MINUTES} minutes.\n\n` +
    `If you didn't create an account, you can ignore this email.`;
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f172a">
      <h2 style="margin:0 0 12px">Verify your email</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Enter this code to finish creating your ${escapeHtml(appName)} account:</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:24px 0">${code}</p>
      <p style="color:#64748b;font-size:13px">It expires in ${OTP_TTL_MINUTES} minutes.
        If you didn't create an account, you can ignore this email.</p>
    </div>`;

  const res = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: appName },
      to: [{ email: to, name }],
      subject: `${code} is your ${appName} verification code`,
      htmlContent,
      textContent
    })
  });

  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Brevo rejected the email (${res.status}): ${detail}`);
  }
  return { delivered: true };
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
