interface EmailMessage {
  to: string;
  subject: string;
  text: string;
}

/** Prints the email to the server log. A real email provider is not connected yet. */
export async function sendEmail({ to, subject, text }: EmailMessage): Promise<void> {
  console.info(`[email] To: ${to}\nSubject: ${subject}\n\n${text}\n`);
}
