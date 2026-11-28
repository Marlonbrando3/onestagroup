import { rejectEmptyContact } from "@/lib/formGuard";

export default async function (req: any, res: any) {
  if (rejectEmptyContact(req, res, { name: req.body?.dataForm?.Name, phone: req.body?.dataForm?.Phone, email: req.body?.dataForm?.Email, honeypot: req.body?.website ?? req.body?.dataForm?.website })) return;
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
    subject: `Wiadomość ze strony od: ${req.body.dataForm.Name}`,
    text: "Hello. This email is for your email verification.",
    html:
      `Dotyczy: ${req.body.Ref}` +
      `<br>` +
      `Email kontaktowy: ${req.body.dataForm.Email}` +
      `<br>` +
      `Telefon kontaktowy: ${req.body.dataForm.Phone}` +
      `<br><br>` +
      `Wiadomość ${req.body.dataForm.Message}` +
      `<br>`,
  };

  try {
    await new Promise((resolve, reject) => {
      transporter.sendMail(mailData, (err: any, info: any) => {
        if (err) {
          console.error(err);
          reject(err);
        } else {
          resolve(info);
        }
      });
    });

    return res.status(200).json({ ok: true });
  } catch (err) {
    console.error("Błąd wysyłki maila:", err);
    return res.status(500).json({ ok: false, error: "MAIL_SEND_FAILED" });
  }
}
