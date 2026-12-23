import type { Configuration } from "../configuration.ts";
import { composeLinkMail } from "../mail/link-mail.ts";
import type { Mailer } from "../mail/mailer.ts";
import { passwordResetLink, RESET_LIFETIME_MINUTES } from "./password-reset.ts";

export const CONFIRMATION_LIFETIME_MINUTES = 60;

type Recipient = { user: { email: string }; token: string };

export type AccountMail = {
  sendConfirmation: (recipient: Recipient) => Promise<void>;
  sendPasswordReset: (recipient: Recipient) => Promise<void>;
};

export function createAccountMail(
  mailer: Mailer,
  { name, publicOrigin }: Configuration,
): AccountMail {
  const send = (mail: Parameters<typeof composeLinkMail>[0]) => {
    mailer.send(composeLinkMail(mail));
    return Promise.resolve();
  };
  return {
    sendConfirmation: ({ user, token }) =>
      send({
        to: user.email,
        subject: `Confirm your email for ${name}`,
        request: `Confirm that this is your email address to finish setting up your ${name} account.`,
        action: "Confirm email",
        link: `${publicOrigin}/verify-email#${token}`,
        note: `The link works for ${CONFIRMATION_LIFETIME_MINUTES} minutes. If you didn't create this account, ignore this email.`,
      }),
    sendPasswordReset: ({ user, token }) =>
      send({
        to: user.email,
        subject: `Reset your ${name} password`,
        request: `Someone asked to reset the password of your ${name} account.`,
        action: "Choose a new password",
        link: passwordResetLink(publicOrigin, token),
        note: `The link works once, for ${RESET_LIFETIME_MINUTES} minutes. If it wasn't you, ignore this email and your password stays the same.`,
      }),
  };
}
