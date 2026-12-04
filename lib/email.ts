import { DomainError } from "@/lib/domainErrors";

export class EmailNotConfiguredError extends DomainError {
  constructor(message = "Email sending is not configured yet. Add RESEND_API_KEY and EMAIL_FROM to the environment.") {
    super(message, 503);
    this.name = "EmailNotConfiguredError";
  }
}

export class EmailDeliveryError extends DomainError {
  constructor(message = "The email could not be sent. Please try again.") {
    super(message, 502);
    this.name = "EmailDeliveryError";
  }
}

export type EmailAttachment = {
  filename: string;
  /** Base64-encoded file content. */
  content: string;
  contentType?: string;
};

// Optional keys are read lazily so this module never forces full env validation.
function emailSender() {
  return process.env.EMAIL_FROM || process.env.INVOICE_EMAIL_FROM || null;
}

function apiKey() {
  return process.env.RESEND_API_KEY || null;
}

export function isEmailConfigured() {
  return Boolean(apiKey() && emailSender());
}

/** Sends a transactional email through Resend. */
export async function sendEmail(options: {
  to: string;
  subject: string;
  html: string;
  attachments?: EmailAttachment[];
}) {
  const from = emailSender();
  const key = apiKey();
  if (!key || !from) {
    throw new EmailNotConfiguredError();
  }

  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${key}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from,
      to: [options.to],
      subject: options.subject,
      html: options.html,
      attachments: options.attachments?.map((attachment) => ({
        filename: attachment.filename,
        content: attachment.content,
        ...(attachment.contentType ? { content_type: attachment.contentType } : {}),
      })),
    }),
  });

  if (!response.ok) {
    const body = await response.json().catch(() => null);
    console.error("[email] Resend rejected the message", response.status, body);
    throw new EmailDeliveryError();
  }
}
