import { rejectEmptyContact } from "@/lib/formGuard";

export default async function (req: any, res: any) {
  if (rejectEmptyContact(req, res, { name: req.body?.name, phone: req.body?.phone, email: req.body?.email, honeypot: req.body?.website })) return;
  let nodemailer = require("nodemailer");

  const endEmail = "marek.marszalek@onesta.com.pl";
  const fromEmail = process.env.FROM_EMAIL;
  const pass = process.env.EMAIL_PASS;

  const transporter = nodemailer.createTransport({
    port: 465,
    host: "mail-serwer141299.lh.pl",
    secure: true,
    tls: {
      ciphers: "SSLv3",
    },
    auth: {
      // type: "OAuth2",
      user: fromEmail,
      pass: pass,
    },
  });

  const mailData = {
    from: fromEmail,
    to: endEmail,
    subject: `Pobyty inwestorskie: ${req.body.name}`,
    text: "Hello. This email is for your email verification.",
    html:
      `Imię i nazwisko: ${req.body.name} ${req.body.lastName}` +
      `<br>` +
      `Email kontaktowy: ${req.body.email}` +
      `<br>` +
      `Telefon kontaktowy: ${req.body.phone}` +
      `<br>` +
      `Czy wysłać oferty? ${req.body.examples}` +
      `<br>` +
      `Termin przylotu: ${req.body.date}` +
      `<br><br>` +
      `Wiadomość: ${req.body.massege}` +
      `<br>`,
  };

  try {
    await transporter.sendMail(mailData);
    return res.status(200).json({ status: 200 });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ status: 500 });
  }
}
