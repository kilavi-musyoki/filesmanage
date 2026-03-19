import nodemailer from 'nodemailer';
import { config } from '../config';
import logger from './logger';

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.port === 465,
  auth:
    config.smtp.user && config.smtp.pass
      ? { user: config.smtp.user, pass: config.smtp.pass }
      : undefined,
});

/**
 * Send a password reset email with the given reset link.
 */
export async function sendPasswordResetEmail(
  to: string,
  resetToken: string
): Promise<void> {
  const resetLink = `${config.frontendUrl}/reset-password/${resetToken}`;

  try {
    await transporter.sendMail({
      from: config.smtp.from,
      to,
      subject: 'SFMS — Password Reset Request',
      html: `
        <h2>Password Reset</h2>
        <p>You requested a password reset for your SFMS account.</p>
        <p>Click the link below to reset your password. This link expires in 1 hour.</p>
        <p><a href="${resetLink}">${resetLink}</a></p>
        <p>If you did not request this reset, you can safely ignore this email.</p>
      `,
    });
    logger.info({ to }, 'Password reset email sent');
  } catch (error) {
    logger.error({ error, to }, 'Failed to send password reset email');
    // Don't throw — we still return the generic response to avoid user enumeration
  }
}

/**
 * Send a welcome email with temporary credentials for a newly created user.
 */
export async function sendWelcomeEmail(
  to: string,
  name: string,
  tempPassword: string
): Promise<void> {
  const loginLink = `${config.frontendUrl}/login`;

  try {
    await transporter.sendMail({
      from: config.smtp.from,
      to,
      subject: 'SFMS — Welcome to Secure File Management System',
      html: `
        <h2>Welcome, ${name}!</h2>
        <p>An account has been created for you on the Secure File Management System.</p>
        <p><strong>Your temporary password:</strong> <code>${tempPassword}</code></p>
        <p>You will be required to change this password on your first login.</p>
        <p><a href="${loginLink}">Login here</a></p>
      `,
    });
    logger.info({ to }, 'Welcome email sent');
  } catch (error) {
    logger.error({ error, to }, 'Failed to send welcome email');
  }
}
