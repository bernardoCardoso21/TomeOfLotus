import { createTransport } from 'nodemailer';

export async function sendMail(mail: {
  to: string;
  subject: string;
  text: string;
}) {
  const transport = createTransport({
    host: process.env.SMTP_HOST,
    port: Number(process.env.SMTP_PORT),
  });
  await transport.sendMail({
    from: 'Tome of Lotus <no-reply@tome-of-lotus.local>',
    ...mail,
  });
}
