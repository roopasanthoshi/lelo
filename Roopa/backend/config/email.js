const nodemailer = require("nodemailer");

const GMAIL_SMTP_HOST = "smtp.gmail.com";
const GMAIL_SMTP_PORT = 587;
const GMAIL_SMTP_SECURE = false;

let cachedTransporter = null;
let cachedCredentialsKey = null;

// Escape basic HTML characters when rendering dynamic text (such as a student's name) in email HTML
const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Read and validate Gmail SMTP credentials from backend/.env
const getEmailConfig = () => {
  const user = String(process.env.EMAIL_USER || "").trim();
  // Google App Passwords are 16 characters and are often copied with spaces between groups
  const pass = String(process.env.EMAIL_PASS || "").replace(/\s+/g, "");
  const from =
    String(process.env.EMAIL_FROM || "").trim() || (user ? `LeLo <${user}>` : "");

  if (!user || !pass) {
    const configError = new Error(
      "Gmail SMTP is not configured. Set EMAIL_USER and EMAIL_PASS in backend/.env."
    );
    configError.code = "EMAIL_CONFIG_MISSING";
    throw configError;
  }

  return { user, pass, from };
};

// Reuse a Nodemailer transporter for Gmail SMTP (recreated if credentials change)
const getTransporter = () => {
  const { user, pass, from } = getEmailConfig();
  const credentialsKey = `${user}:${pass}`;

  if (!cachedTransporter || cachedCredentialsKey !== credentialsKey) {
    cachedTransporter = nodemailer.createTransport({
      host: GMAIL_SMTP_HOST,
      port: GMAIL_SMTP_PORT,
      secure: GMAIL_SMTP_SECURE,
      auth: {
        user,
        pass,
      },
    });
    cachedCredentialsKey = credentialsKey;
    console.log(
      `[EmailService] Initialized Gmail SMTP transporter (host=${GMAIL_SMTP_HOST}, port=${GMAIL_SMTP_PORT}, secure=${GMAIL_SMTP_SECURE}, user=${user}, from="${from}", passConfigured=true)`
    );
  }

  return cachedTransporter;
};

// Classify SMTP failures into safe, secret-free errors for backend logs
const wrapSmtpError = (error) => {
  if (
    error?.code === "EMAIL_CONFIG_MISSING" ||
    error?.code === "EMAIL_DELIVERY_FAILED" ||
    error?.code === "EMAIL_AUTH_FAILED"
  ) {
    return error;
  }

  const smtpCode = error?.code || "UNKNOWN";
  const responseCode = error?.responseCode;
  const isAuthError =
    smtpCode === "EAUTH" || responseCode === 535 || responseCode === 534;

  if (isAuthError) {
    const authError = new Error(
      `Gmail SMTP authentication failed (code=${smtpCode}, responseCode=${responseCode || "n/a"}). Verify EMAIL_USER and your Google App Password in EMAIL_PASS.`
    );
    authError.code = "EMAIL_AUTH_FAILED";
    return authError;
  }

  const deliveryError = new Error(
    `Gmail SMTP email delivery failed (code=${smtpCode}, responseCode=${responseCode || "n/a"}, command=${error?.command || "n/a"}).`
  );
  deliveryError.code = "EMAIL_DELIVERY_FAILED";
  return deliveryError;
};

// Verify Gmail SMTP connectivity and credentials without sending an email
const verifyEmailConnection = async () => {
  try {
    const transporter = getTransporter();
    await transporter.verify();
    console.log(
      `[EmailService] SMTP verify() PASSED (${GMAIL_SMTP_HOST}:${GMAIL_SMTP_PORT})`
    );
    return true;
  } catch (error) {
    const safeError = wrapSmtpError(error);
    console.error(
      `[EmailService] SMTP verify() FAILED (code=${safeError.code}): ${safeError.message}`
    );
    throw safeError;
  }
};

// Reusable helper to send an email via Gmail SMTP
const sendEmail = async ({ to, subject, text, html }) => {
  const cleanRecipient = String(to || "").trim().toLowerCase();

  if (!cleanRecipient || !subject || (!text && !html)) {
    const invalidError = new Error(
      "Email recipient, subject, and content are required."
    );
    invalidError.code = "EMAIL_INVALID_PAYLOAD";
    throw invalidError;
  }

  try {
    const { from } = getEmailConfig();
    const transporter = getTransporter();

    console.log(
      `[EmailService] Sending email via Gmail SMTP (to=${cleanRecipient}, subject="${subject}")`
    );

    const info = await transporter.sendMail({
      from,
      to: cleanRecipient,
      subject,
      text,
      html,
    });

    const acceptedList = Array.isArray(info?.accepted)
      ? info.accepted.map((addr) => String(addr).trim().toLowerCase())
      : [];
    const rejectedList = Array.isArray(info?.rejected)
      ? info.rejected.map((addr) => String(addr).trim().toLowerCase())
      : [];

    const wasAccepted =
      acceptedList.includes(cleanRecipient) && rejectedList.length === 0;

    if (!wasAccepted) {
      console.error(
        `[EmailService] sendMail NOT accepted (to=${cleanRecipient}, accepted=${acceptedList.length}, rejected=${rejectedList.length}, response="${info?.response || "n/a"}")`
      );
      const rejectedError = new Error(
        "Gmail SMTP server did not accept the recipient email address."
      );
      rejectedError.code = "EMAIL_DELIVERY_FAILED";
      throw rejectedError;
    }

    console.log(
      `[EmailService] sendMail ACCEPTED (to=${cleanRecipient}, messageId=${info.messageId || "n/a"}, response="${info.response || "n/a"}")`
    );

    return info;
  } catch (error) {
    const safeError = wrapSmtpError(error);
    console.error(
      `[EmailService] sendMail FAILED (to=${cleanRecipient}, code=${safeError.code}): ${safeError.message}`
    );
    throw safeError;
  }
};

// Send a branded LeLo 6-digit password reset OTP email
const sendOtpEmail = async ({ toEmail, userName, otp }) => {
  const safeName = escapeHtml(userName || "there");
  const displayName = String(userName || "there").trim() || "there";

  const subject = "Your LeLo password reset OTP";

  const text = [
    "LeLo - Need It? LeLo. Have It? DeDo!",
    "",
    `Hi ${displayName},`,
    "",
    "Use the 6-digit verification code below to reset your LeLo account password:",
    "",
    `${otp}`,
    "",
    "This OTP expires in 5 minutes and can only be used once.",
    "Security notice: Do not share this OTP with anyone.",
    "",
    "If you did not request a password reset, you can safely ignore this email.",
  ].join("\n");

  const html = `
    <div style="font-family: Arial, sans-serif; max-width: 560px; margin: 0 auto; border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; background-color: #ffffff; color: #1f2937;">
      <div style="background-color: #364516; padding: 18px 24px;">
        <h1 style="margin: 0; font-size: 22px; color: #f3f6ec; letter-spacing: 0.5px;">LeLo</h1>
        <p style="margin: 4px 0 0; font-size: 12px; color: #d9e2c1;">Need It? LeLo. Have It? DeDo!</p>
      </div>
      <div style="padding: 24px; line-height: 1.6;">
        <h2 style="margin: 0 0 12px; font-size: 18px; color: #1f2937;">Password Reset OTP</h2>
        <p style="margin: 0 0 12px;">Hi ${safeName},</p>
        <p style="margin: 0 0 16px;">Use the 6-digit verification code below to reset your LeLo account password:</p>
        <div style="margin: 18px 0; padding: 14px 22px; display: inline-block; background-color: #f3f6ec; border: 1px solid #c5d1a5; border-radius: 8px; font-size: 28px; font-weight: bold; letter-spacing: 6px; color: #364516;">
          ${escapeHtml(otp)}
        </div>
        <p style="margin: 16px 0 8px;">This OTP expires in <strong>5 minutes</strong> and can only be used once.</p>
        <p style="margin: 0 0 16px; color: #b91c1c; font-weight: 600;">Do not share this OTP with anyone. LeLo will never ask you for this code.</p>
        <p style="margin: 0; font-size: 13px; color: #6b7280;">If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    </div>
  `;

  return sendEmail({
    to: toEmail,
    subject,
    text,
    html,
  });
};

module.exports = {
  sendEmail,
  sendOtpEmail,
  verifyEmailConnection,
};
