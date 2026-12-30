import { OTP_TTL_MINUTES } from "../utils/otp.js";

const BREVO_URL = "https://api.brevo.com/v3/smtp/email";

// Demo and test accounts use reserved domains that can never receive mail;
// sending to them would only bounce and hurt the sender's reputation.
export function isReservedAddress(email) {
  return /\.(local|test|example|invalid|localhost)$/i.test(email);
}

// Sends the sign-up verification code through Brevo's transactional email API.
// Without BREVO_API_KEY (local development) the code is printed to the API
// terminal instead, so sign-up can be tested without an email account.
// Sends one email through Brevo's transactional email API.
// Without BREVO_API_KEY (local development) the email is printed to the API
// terminal instead, so flows can be tested without an email account.
export async function sendEmail({ to, name, subject, htmlContent, textContent }) {
  const apiKey = process.env.BREVO_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("BREVO_API_KEY is not set; cannot send email");
    }
    console.log(`[mail:dev] To ${to}: ${subject}\n${textContent}\n(set BREVO_API_KEY to send real email)`);
    return { delivered: false };
  }

  const senderEmail = process.env.MAIL_FROM_EMAIL;
  if (!senderEmail) {
    throw new Error("MAIL_FROM_EMAIL is not set; Brevo needs a verified sender address");
  }

  const res = await fetch(BREVO_URL, {
    method: "POST",
    headers: {
      "api-key": apiKey,
      "content-type": "application/json",
      accept: "application/json"
    },
    body: JSON.stringify({
      sender: { email: senderEmail, name: appName() },
      to: [{ email: to, name }],
      subject,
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

export async function sendVerificationCode({ to, name, code }) {
  const app = appName();
  const textContent =
    `Hi ${name},\n\nYour ${app} verification code is ${code}.\n` +
    `It expires in ${OTP_TTL_MINUTES} minutes.\n\n` +
    `If you didn't create an account, you can ignore this email.`;
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f172a">
      <h2 style="margin:0 0 12px">Verify your email</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Enter this code to finish creating your ${escapeHtml(app)} account:</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:24px 0">${code}</p>
      <p style="color:#64748b;font-size:13px">It expires in ${OTP_TTL_MINUTES} minutes.
        If you didn't create an account, you can ignore this email.</p>
    </div>`;

  return sendEmail({
    to,
    name,
    subject: `${code} is your ${app} verification code`,
    htmlContent,
    textContent
  });
}

export async function sendPasswordResetCode({ to, name, code }) {
  const app = appName();
  const textContent =
    `Hi ${name},\n\nYour ${app} password reset code is ${code}.\n` +
    `It expires in ${OTP_TTL_MINUTES} minutes.\n\n` +
    `If you didn't ask to reset your password, you can ignore this email. Your password stays the same.`;
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f172a">
      <h2 style="margin:0 0 12px">Reset your password</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p>Enter this code to set a new password for your ${escapeHtml(app)} account:</p>
      <p style="font-size:32px;font-weight:bold;letter-spacing:8px;margin:24px 0">${code}</p>
      <p style="color:#64748b;font-size:13px">It expires in ${OTP_TTL_MINUTES} minutes.
        If you didn't ask to reset your password, you can ignore this email. Your password stays the same.</p>
    </div>`;

  return sendEmail({
    to,
    name,
    subject: `${code} is your ${app} password reset code`,
    htmlContent,
    textContent
  });
}

// Email copy of an in-app notification, with a button back to the app.
export async function sendNotificationEmail({ to, name, title, body, link }) {
  const app = appName();
  const url = link ? `${clientUrl()}${link}` : clientUrl();
  const textContent = `Hi ${name},\n\n${title}\n\n${body}\n\nOpen ${app}: ${url}`;
  const htmlContent = `
    <div style="font-family:Arial,sans-serif;max-width:480px;margin:auto;color:#0f172a">
      <h2 style="margin:0 0 12px">${escapeHtml(title)}</h2>
      <p>Hi ${escapeHtml(name)},</p>
      <p style="line-height:1.5">${escapeHtml(body)}</p>
      <p style="margin:24px 0">
        <a href="${escapeHtml(url)}" style="background:#0f172a;color:#fff;padding:10px 18px;border-radius:999px;text-decoration:none;font-size:14px">Open ${escapeHtml(app)}</a>
      </p>
      <p style="color:#64748b;font-size:12px">You're receiving this because of activity on your ${escapeHtml(app)} account.</p>
    </div>`;

  return sendEmail({ to, name, subject: `${title} · ${app}`, htmlContent, textContent });
}

function appName() {
  return process.env.MAIL_FROM_NAME || "CoLiving";
}

function clientUrl() {
  return (process.env.CLIENT_URL || "http://127.0.0.1:5173").replace(/\/$/, "");
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
}
