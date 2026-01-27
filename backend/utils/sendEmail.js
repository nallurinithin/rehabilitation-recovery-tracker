import nodemailer from 'nodemailer';

const sendEmail = async (options) => {
    // 1. Create Transporter
    // If env vars are present, use them. Otherwise, try Ethereal or just log.
    // Ideally user provides SendGrid/Gmail/SMTP details.

    // Fallback logic for Development if no Auth provided:
    // We will just log to console to enable testing WITHOUT real email first.
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASS) {
        console.log("==========================================");
        console.log("EMAIL SERVICE MOCK (No Credentials Found)");
        console.log(`To: ${options.email}`);
        console.log(`Subject: ${options.subject}`);
        console.log(`Message: ${options.message}`);
        console.log("==========================================");
        return;
    }

    const transporter = nodemailer.createTransport({
        host: process.env.EMAIL_HOST || 'smtp.gmail.com',
        port: process.env.EMAIL_PORT || 587,
        secure: false, // true for 465, false for other ports
        auth: {
            user: process.env.EMAIL_USER,
            pass: process.env.EMAIL_PASS
        }
    });

    // 2. Define Email Options
    const mailOptions = {
        from: `"Rehab Tracker Support" <${process.env.EMAIL_FROM || process.env.EMAIL_USER}>`,
        to: options.email,
        subject: options.subject,
        html: options.html || options.message // Support HTML
    };

    // 3. Send Email
    await transporter.sendMail(mailOptions);
};

export default sendEmail;
