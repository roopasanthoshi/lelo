const BREVO_API_URL = "https://api.brevo.com/v3/smtp/email";
const REQUEST_TIMEOUT_MS = 15000;
const BASIC_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Escape basic HTML characters when rendering dynamic text (such as a student's name) in email HTML
const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

// Support either a plain email ("sender@example.com") or legacy "Name <sender@example.com>" format
const parseSenderAddress = (rawValue) => {
  const trimmed = String(rawValue || "").trim();
  const angleMatch = trimmed.match(/^(.*?)<([^>]+)>$/);
  if (angleMatch) {
    return {
      name: angleMatch[1].trim().replace(/^["']|["']$/g, ""),
      email: angleMatch[2].trim(),
    };
  }
  return { name: "", email: trimmed };
};

// Strip accidental secret echoes and cap length before logging API error text
const sanitizeErrorText = (value, secretToRedact) => {
  let text = String(value || "").trim();
  if (secretToRedact) {
    text = text.split(secretToRedact).join("[REDACTED]");
  }
  if (text.length > 200) {
    text = `${text.slice(0, 200)}...`;
  }
  return text;
};

// Read and validate Brevo HTTPS API configuration from environment variables
const getEmailConfig = () => {
  const apiKey = String(process.env.BREVO_API_KEY || "").trim();
  const parsedFrom = parseSenderAddress(process.env.EMAIL_FROM);
  const senderEmail = parsedFrom.email;
  const senderName =
    String(process.env.EMAIL_FROM_NAME || "").trim() ||
    parsedFrom.name ||
    "LeLo";

  if (!apiKey) {
    const configError = new Error(
      "Brevo email API is not configured. Set BREVO_API_KEY in your environment variables."
    );
    configError.code = "EMAIL_CONFIG_MISSING";
    throw configError;
  }

  if (apiKey.startsWith("xsmtpsib-")) {
    const keyTypeError = new Error(
      "BREVO_API_KEY appears to be a Brevo SMTP key instead of a v3 API key. Generate an API key in Brevo (SMTP & API -> API Keys)."
    );
    keyTypeError.code = "EMAIL_CONFIG_INVALID";
    throw keyTypeError;
  }

  if (!senderEmail || !BASIC_EMAIL_REGEX.test(senderEmail)) {
    const fromError = new Error(
      "EMAIL_FROM must be a valid sender email address verified in Brevo."
    );
    fromError.code = "EMAIL_CONFIG_MISSING";
    throw fromError;
  }

  return { apiKey, senderEmail, senderName };
};

// Classify Brevo API and network failures into safe, secret-free errors
const wrapEmailError = (error, secretToRedact) => {
  if (
    error?.code === "EMAIL_CONFIG_MISSING" ||
    error?.code === "EMAIL_CONFIG_INVALID" ||
    error?.code === "EMAIL_INVALID_PAYLOAD" ||
    error?.code === "EMAIL_AUTH_FAILED" ||
    error?.code === "EMAIL_DELIVERY_FAILED"
  ) {
    return error;
  }

  const errorName = error?.name || "Error";
  const errorCode = error?.code || error?.cause?.code || "UNKNOWN";
  const safeMessage = sanitizeErrorText(error?.message, secretToRedact);
  const deliveryError = new Error(
    `Brevo API request failed (name=${errorName}, code=${errorCode}${safeMessage ? `, message="${safeMessage}"` : ""}).`
  );
  deliveryError.code = "EMAIL_DELIVERY_FAILED";
  return deliveryError;
};

// Validate Brevo HTTPS API configuration without sending an email or opening SMTP sockets
const verifyEmailConnection = async () => {
  try {
    const { senderEmail, senderName } = getEmailConfig();
    console.log(
      `[EmailService] Brevo HTTPS API configuration ready (endpoint=${BREVO_API_URL}, sender="${senderName} <${senderEmail}>", apiKeyConfigured=true)`
    );
    return true;
  } catch (error) {
    const safeError = wrapEmailError(error);
    console.error(
      `[EmailService] Brevo configuration check FAILED (code=${safeError.code}): ${safeError.message}`
    );
    throw safeError;
  }
};

// Reusable helper to send an email via Brevo HTTPS Transactional Email API (port 443)
const sendEmail = async ({ to, subject, text, html }) => {
  const cleanRecipient = String(to || "").trim().toLowerCase();

  if (!cleanRecipient || !subject || (!text && !html)) {
    const invalidError = new Error(
      "Email recipient, subject, and content are required."
    );
    invalidError.code = "EMAIL_INVALID_PAYLOAD";
    throw invalidError;
  }

  let apiKey = "";

  try {
    const config = getEmailConfig();
    apiKey = config.apiKey;

    const payload = {
      sender: {
        name: config.senderName,
        email: config.senderEmail,
      },
      to: [{ email: cleanRecipient }],
      subject,
    };

    if (text) payload.textContent = text;
    if (html) payload.htmlContent = html;

    console.log(
      `[EmailService] Sending email via Brevo HTTPS API (to=${cleanRecipient}, subject="${subject}")`
    );

    const response = await fetch(BREVO_API_URL, {
      method: "POST",
      headers: {
        "api-key": apiKey,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });

    const rawBody = await response.text();
    let parsedBody = null;
    if (rawBody) {
      try {
        parsedBody = JSON.parse(rawBody);
      } catch {
        parsedBody = null;
      }
    }

    if (!response.ok) {
      const brevoCode = sanitizeErrorText(parsedBody?.code, apiKey);
      const brevoMessage = sanitizeErrorText(
        parsedBody?.message || rawBody,
        apiKey
      );
      const isAuthError = response.status === 401 || response.status === 403;

      const apiError = new Error(
        `Brevo API returned HTTP ${response.status}${brevoCode ? ` (code=${brevoCode})` : ""}${brevoMessage ? `: ${brevoMessage}` : ""}`
      );
      apiError.code = isAuthError ? "EMAIL_AUTH_FAILED" : "EMAIL_DELIVERY_FAILED";
      throw apiError;
    }

    const messageId = parsedBody?.messageId || null;

    console.log(
      `[EmailService] Brevo API ACCEPTED (to=${cleanRecipient}, status=${response.status}, messageId=${messageId || "n/a"})`
    );

    return {
      messageId,
      accepted: [cleanRecipient],
      rejected: [],
    };
  } catch (error) {
    const safeError = wrapEmailError(error, apiKey);
    console.error(
      `[EmailService] Brevo send FAILED (to=${cleanRecipient}, code=${safeError.code}): ${safeError.message}`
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
