import { rejectEmptyContact } from "@/lib/formGuard";

export default async function (req: any, res: any) {
  if (rejectEmptyContact(req, res, { name: req.body?.name, phone: req.body?.phone, email: req.body?.mail, honeypot: req.body?.website })) return;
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
    subject: `Jestem zainteresowany nieruchomością ${req.body.id}`,
    text: "Hello. This email is for your email verification.",
    html:
      `Imię : ${req.body.name}` +
      `<br>` +
      `Telefon kontaktowy: ${req.body.phone}` +
      `<br><br>` +
      `E-mail: ${req.body.mail}` +
      `<br><br>` +
      `Wiadomość: ${req.body.massege}` +
      `<br><br>` +
      `Ogłoszenie nr. ${req.body.ref} `,
  };

  try {
    await transporter.sendMail(mailData);
    return res.status(200).json({ msg: "sended", status: 200 });
  } catch (err) {
    console.error(err);
    return res.status(500).json({ msg: "MAIL_SEND_FAILED", status: 500 });
  }
}
