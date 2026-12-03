import "server-only";

type Email = { to: string; subject: string; html: string; text: string };

/**
 * Sends a transactional email through Resend's HTTP API.
 * In development without RESEND_API_KEY, the email is printed to the server
 * console instead, so sign-in works locally with no email account.
 */
export async function sendEmail(email: Email): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("RESEND_API_KEY is not set");
    }
    console.info(`\n[dev email] To: ${email.to}\nSubject: ${email.subject}\n${email.text}\n`);
    return;
  }

  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from: process.env.EMAIL_FROM ?? "Make My Cart <onboarding@resend.dev>",
      to: email.to,
      subject: email.subject,
      html: email.html,
      text: email.text,
    }),
  });

  if (!res.ok) {
    // Don't log the response body: it can echo the recipient address.
    throw new Error(`Resend request failed with status ${res.status}`);
  }
}

export function magicLinkEmail(url: string): Omit<Email, "to"> {
  return {
    subject: "Your Make My Cart sign-in link",
    text: `Sign in to Make My Cart:\n${url}\n\nThis link expires in 10 minutes. If you didn't request it, ignore this email.`,
    html: `
      <div style="font-family:system-ui,sans-serif;max-width:480px;margin:auto;padding:24px">
        <h2 style="margin:0 0 16px">Sign in to Make My Cart</h2>
        <p>Click the button below to sign in. This link expires in 10 minutes.</p>
        <p><a href="${url}" style="display:inline-block;background:#4f46e5;color:#fff;padding:10px 18px;border-radius:8px;text-decoration:none">Sign in</a></p>
        <p style="color:#666;font-size:13px">If you didn't request this, you can ignore this email.</p>
      </div>`,
  };
}
