"use strict";

require("dotenv").config();
const path = require("path");
const express = require("express");
const nodemailer = require("nodemailer");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const GMAIL_USER = (process.env.GMAIL_USER || "syndron.technologies@gmail.com").trim();
const GMAIL_APP_PASSWORD = (process.env.GMAIL_APP_PASSWORD || "").replace(/\s+/g, "");

app.use((req, res, next) => {
  const origin = req.headers.origin;
  if (origin && /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type,Accept");
  }
  if (req.method === "OPTIONS") {
    return res.sendStatus(204);
  }
  next();
});

app.use(express.json({ limit: "100kb" }));
app.use(express.static(path.join(__dirname)));

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createTransporter() {
  if (!GMAIL_APP_PASSWORD) {
    return null;
  }
  return nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 465,
    secure: true,
    auth: {
      user: GMAIL_USER,
      pass: GMAIL_APP_PASSWORD
    }
  });
}

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const phoneRegex = /^[+]?[\d\s\-().]{10,20}$/;

function isValidPhone(val) {
  const trimmed = String(val || "").trim();
  const digits = trimmed.replace(/\D/g, "");
  return phoneRegex.test(trimmed) && digits.length >= 10 && digits.length <= 15;
}

app.post("/api/contact", async (req, res) => {
  const { fullName, email, phone, company, service, message } = req.body || {};

  if (
    !fullName || String(fullName).trim().length < 2 || !/[a-zA-Z]/.test(String(fullName)) ||
    !email || !emailRegex.test(String(email).trim()) ||
    !phone || !isValidPhone(phone) ||
    !service || String(service).trim() === "" ||
    !message || String(message).trim().length < 10
  ) {
    return res.status(400).json({ error: "Please provide all required inquiry fields." });
  }

  const transporter = createTransporter();
  if (!transporter) {
    return res.status(503).json({
      error: "Email service is not configured yet. Please set GMAIL_APP_PASSWORD in .env."
    });
  }

  const safeName = escapeHtml(fullName.trim());
  const safeEmail = escapeHtml(email.trim());
  const safePhone = escapeHtml(phone.trim());
  const safeCompany = escapeHtml((company || "Not specified").trim() || "Not specified");
  const safeService = escapeHtml(service.trim());
  const safeMessage = escapeHtml(message.trim()).replace(/\n/g, "<br>");
  const submittedAt = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  // 1. Admin notification email to syndron.technologies@gmail.com
  const adminMail = {
    from: `"SYNDRON Website" <${GMAIL_USER}>`,
    to: GMAIL_USER,
    replyTo: email.trim(),
    subject: `New Inquiry: ${service.trim()} — ${fullName.trim()}`,
    text: [
      "New Project Inquiry from syndron.in",
      "-----------------------------------",
      `Full Name: ${fullName.trim()}`,
      `Business Email: ${email.trim()}`,
      `Phone Number: ${phone.trim()}`,
      `Company Name: ${(company || "Not specified").trim() || "Not specified"}`,
      `Service Interested In: ${service.trim()}`,
      `Submitted At (IST): ${submittedAt}`,
      "",
      "Message:",
      message.trim()
    ].join("\n"),
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e6e4f0; border-radius: 10px; overflow: hidden;">
        <div style="background: #0F1117; color: #FFFFFF; padding: 20px 24px;">
          <h2 style="margin: 0; font-size: 18px;">New Business Inquiry — SYNDRON Technologies</h2>
          <p style="margin: 4px 0 0; font-size: 13px; color: #B8BCCB;">Submitted via syndron.in on ${escapeHtml(submittedAt)} IST</p>
        </div>
        <div style="padding: 24px; background: #FFFFFF; color: #1B1E28;">
          <table style="width: 100%; border-collapse: collapse; font-size: 14px;">
            <tr><td style="padding: 8px 0; color: #6C7080; width: 170px;"><strong>Full Name:</strong></td><td style="padding: 8px 0;">${safeName}</td></tr>
            <tr><td style="padding: 8px 0; color: #6C7080;"><strong>Business Email:</strong></td><td style="padding: 8px 0;"><a href="mailto:${safeEmail}">${safeEmail}</a></td></tr>
            <tr><td style="padding: 8px 0; color: #6C7080;"><strong>Phone Number:</strong></td><td style="padding: 8px 0;">${safePhone}</td></tr>
            <tr><td style="padding: 8px 0; color: #6C7080;"><strong>Company Name:</strong></td><td style="padding: 8px 0;">${safeCompany}</td></tr>
            <tr><td style="padding: 8px 0; color: #6C7080;"><strong>Service Interested In:</strong></td><td style="padding: 8px 0; color: #6D3BF2; font-weight: 600;">${safeService}</td></tr>
          </table>
          <hr style="border: 0; border-top: 1px solid #e6e4f0; margin: 16px 0;">
          <p style="margin: 0 0 8px; font-size: 13px; color: #6C7080;"><strong>Message:</strong></p>
          <div style="padding: 14px; background: #F6F5FA; border-radius: 8px; font-size: 14px; line-height: 1.6;">${safeMessage}</div>
        </div>
      </div>
    `
  };

  // 2. Thank-you auto-reply email to the user
  const userMail = {
    from: `"SYNDRON Technologies" <${GMAIL_USER}>`,
    to: email.trim(),
    replyTo: GMAIL_USER,
    subject: "Thank you for contacting SYNDRON Technologies",
    text: [
      `Hi ${fullName.trim()},`,
      "",
      "Thank you for reaching out to SYNDRON Technologies.",
      `We have received your inquiry regarding "${service.trim()}" and our team will review your requirements and get back to you shortly.`,
      "",
      "Your submitted message:",
      message.trim(),
      "",
      "If you need immediate assistance, you can reach us at:",
      "Phone (India): +91 89286 78948 / +91 93242 42955",
      `Email: ${GMAIL_USER}`,
      "Website: https://syndron.in",
      "",
      "Best regards,",
      "SYNDRON Technologies"
    ].join("\n"),
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 620px; margin: 0 auto; border: 1px solid #e6e4f0; border-radius: 10px; overflow: hidden;">
        <div style="background: linear-gradient(135deg, #0F1117 0%, #241942 100%); color: #FFFFFF; padding: 24px;">
          <h2 style="margin: 0; font-size: 20px;">Thank You for Contacting SYNDRON Technologies</h2>
        </div>
        <div style="padding: 24px; background: #FFFFFF; color: #1B1E28; font-size: 14px; line-height: 1.65;">
          <p style="margin-top: 0;">Hi <strong>${safeName}</strong>,</p>
          <p>Thank you for reaching out to <strong>SYNDRON Technologies</strong>. We have received your inquiry regarding <strong>${safeService}</strong>, and our team will review your details and respond shortly.</p>
          <div style="padding: 14px; background: #F6F5FA; border-left: 3px solid #6D3BF2; border-radius: 6px; margin: 16px 0;">
            <div style="font-size: 12px; color: #6C7080; margin-bottom: 4px;"><strong>Your Message Summary:</strong></div>
            <div>${safeMessage}</div>
          </div>
          <p style="margin-bottom: 8px;"><strong>Direct Contact Details:</strong></p>
          <ul style="padding-left: 18px; margin-top: 0; color: #4A4D5A;">
            <li>Phone (India): <a href="tel:+918928678948">+91 89286 78948</a> / <a href="tel:+919324242955">+91 93242 42955</a></li>
            <li>Email: <a href="mailto:${escapeHtml(GMAIL_USER)}">${escapeHtml(GMAIL_USER)}</a></li>
            <li>Website: <a href="https://syndron.in">https://syndron.in</a></li>
          </ul>
          <p style="margin-bottom: 0;">Best regards,<br><strong>SYNDRON Technologies</strong></p>
        </div>
      </div>
    `
  };

  try {
    const adminInfo = await transporter.sendMail(adminMail);
    const userInfo = await transporter.sendMail(userMail);
    console.log("Contact emails sent:", {
      adminAccepted: adminInfo.accepted,
      adminRejected: adminInfo.rejected,
      userAccepted: userInfo.accepted,
      userRejected: userInfo.rejected
    });
    return res.json({ ok: true, message: "Inquiry and confirmation emails sent successfully." });
  } catch (err) {
    console.error("SMTP error (/api/contact):", err);
    return res.status(500).json({ error: "Failed to send email via SMTP. Please verify Gmail App Password settings." });
  }
});

app.post("/api/notify", async (req, res) => {
  const { email } = req.body || {};

  if (!email || !emailRegex.test(String(email).trim())) {
    return res.status(400).json({ error: "Please enter a valid email address." });
  }

  const transporter = createTransporter();
  if (!transporter) {
    return res.status(503).json({
      error: "Email service is not configured yet. Please set GMAIL_APP_PASSWORD in .env."
    });
  }

  const cleanEmail = String(email).trim();
  const safeEmail = escapeHtml(cleanEmail);
  const submittedAt = new Date().toLocaleString("en-IN", { timeZone: "Asia/Kolkata" });

  const adminNotify = {
    from: `"SYNDRON Website" <${GMAIL_USER}>`,
    to: GMAIL_USER,
    replyTo: cleanEmail,
    subject: `New Launch Update Subscriber: ${cleanEmail}`,
    text: `New "Be the First to Know" subscriber on syndron.in:\nEmail: ${cleanEmail}\nTime (IST): ${submittedAt}`,
    html: `<p>New <strong>Be the First to Know</strong> subscriber on syndron.in:</p><p><strong>Email:</strong> ${safeEmail}<br><strong>Time (IST):</strong> ${escapeHtml(submittedAt)}</p>`
  };

  const userNotify = {
    from: `"SYNDRON Technologies" <${GMAIL_USER}>`,
    to: cleanEmail,
    replyTo: GMAIL_USER,
    subject: "You're on the list — SYNDRON Technologies",
    text: [
      "Thank you for subscribing to updates from SYNDRON Technologies.",
      "We'll notify you as soon as our upcoming innovations launch.",
      "",
      "Website: https://syndron.in",
      "Phone (India): +91 89286 78948 / +91 93242 42955"
    ].join("\n"),
    html: `
      <div style="font-family: 'Segoe UI', Arial, sans-serif; max-width: 580px; margin: 0 auto; border: 1px solid #e6e4f0; border-radius: 10px; padding: 24px;">
        <h2 style="margin-top: 0; color: #0F1117;">You're on the list!</h2>
        <p style="color: #4A4D5A; line-height: 1.6;">Thank you for connecting with <strong>SYNDRON Technologies</strong>. We will notify you as soon as our upcoming digital experiences and innovations launch.</p>
        <p style="color: #4A4D5A; font-size: 13px; margin-bottom: 0;">SYNDRON Technologies &bull; <a href="https://syndron.in">https://syndron.in</a> &bull; +91 89286 78948 / +91 93242 42955</p>
      </div>
    `
  };

  try {
    const adminInfo = await transporter.sendMail(adminNotify);
    const userInfo = await transporter.sendMail(userNotify);
    console.log("Notify emails sent:", {
      adminAccepted: adminInfo.accepted,
      userAccepted: userInfo.accepted
    });
    return res.json({ ok: true, message: "Subscribed and confirmation email sent." });
  } catch (err) {
    console.error("SMTP error (/api/notify):", err);
    return res.status(500).json({ error: "Failed to send email via SMTP. Please verify Gmail App Password settings." });
  }
});

app.use((req, res) => {
  res.status(404).sendFile(path.join(__dirname, "404.html"));
});

app.listen(PORT, () => {
  console.log(`SYNDRON Technologies server running at http://localhost:${PORT}`);
});
