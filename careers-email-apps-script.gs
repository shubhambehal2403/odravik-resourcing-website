/**
 * Odravik Resourcing — Careers email notifications
 *
 * Deploy as a Google Apps Script Web App:
 *   Execute as: Me
 *   Who has access: Anyone
 *
 * This endpoint is called only after the Careers application and CV
 * have been saved successfully in Supabase. It does not receive or store
 * the CV file. Admins download the CV from the private Careers dashboard.
 */

const CAREERS_ADMIN_EMAIL = "shubham.behal@odravikresourcing.com";
const CAREERS_COMPANY_NAME = "Odravik Resourcing";
const CAREERS_RATE_LIMIT_SECONDS = 3600;
const CAREERS_MAX_EMAILS_PER_HOUR = 3;

function doGet() {
  return jsonResponse({
    ok: true,
    service: "Odravik Careers email notifications",
    message: "This endpoint accepts Careers application notifications by POST."
  });
}

function doPost(e) {
  try {
    const data = (e && e.parameter) ? e.parameter : {};

    // Quietly discard bot submissions that fill the hidden honeypot field.
    if (String(data.website || "").trim() !== "") {
      return jsonResponse({ ok: true });
    }

    const applicantName = cleanText(data.applicant_name, 150);
    const applicantEmail = cleanEmail(data.applicant_email);
    const applicantPhone = cleanText(data.applicant_phone, 30);
    const jobTitle = cleanText(data.job_title, 180);
    const applicationId = cleanText(data.application_id, 100);

    if (!applicantName || !applicantEmail || !applicantPhone || !jobTitle || !applicationId) {
      return jsonResponse({
        ok: false,
        error: "Missing required application details."
      });
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(applicantEmail)) {
      return jsonResponse({ ok: false, error: "Invalid applicant email address." });
    }

    if (!allowEmailNotification(applicantEmail)) {
      return jsonResponse({
        ok: false,
        error: "Notification limit reached for this email address. The application is still saved."
      });
    }

    const safeName = escapeHtml(applicantName);
    const safeEmail = escapeHtml(applicantEmail);
    const safePhone = escapeHtml(applicantPhone);
    const safeJob = escapeHtml(jobTitle);
    const safeApplicationId = escapeHtml(applicationId);
    const timestamp = Utilities.formatDate(
      new Date(),
      Session.getScriptTimeZone() || "Asia/Kolkata",
      "dd MMM yyyy, hh:mm a"
    );

    const adminSubject = "New Careers Application – " + applicantName + " | " + jobTitle;
    const adminBody =
      "A new application has been submitted on the Odravik Resourcing Careers page.\n\n" +
      "Applicant: " + applicantName + "\n" +
      "Email: " + applicantEmail + "\n" +
      "Phone: " + applicantPhone + "\n" +
      "Position: " + jobTitle + "\n" +
      "Application reference: " + applicationId + "\n" +
      "Received: " + timestamp + "\n\n" +
      "The CV was saved in the private Supabase candidate-cvs bucket. " +
      "Sign in to the Odravik Careers Admin Dashboard to review the application and download the CV.\n\n" +
      "This notification does not contain a public CV link.";

    const adminHtml =
      '<p>A new application has been submitted on the <strong>Odravik Resourcing Careers</strong> page.</p>' +
      '<table cellpadding="7" cellspacing="0" style="border-collapse:collapse">' +
      '<tr><td><strong>Applicant</strong></td><td>' + safeName + '</td></tr>' +
      '<tr><td><strong>Email</strong></td><td>' + safeEmail + '</td></tr>' +
      '<tr><td><strong>Phone</strong></td><td>' + safePhone + '</td></tr>' +
      '<tr><td><strong>Position</strong></td><td>' + safeJob + '</td></tr>' +
      '<tr><td><strong>Application reference</strong></td><td>' + safeApplicationId + '</td></tr>' +
      '<tr><td><strong>Received</strong></td><td>' + escapeHtml(timestamp) + '</td></tr>' +
      '</table>' +
      '<p>The CV is saved in the private Supabase <code>candidate-cvs</code> bucket. ' +
      'Sign in to the Odravik Careers Admin Dashboard to review this application and download the CV.</p>' +
      '<p>No public CV link has been created.</p>';

    MailApp.sendEmail({
      to: CAREERS_ADMIN_EMAIL,
      subject: adminSubject,
      body: adminBody,
      htmlBody: adminHtml,
      replyTo: applicantEmail,
      name: CAREERS_COMPANY_NAME + " Careers"
    });

    const candidateSubject = "Application Received – " + CAREERS_COMPANY_NAME;
    const candidateBody =
      "Dear " + applicantName + ",\n\n" +
      "Thank you for applying for the " + jobTitle + " position at " + CAREERS_COMPANY_NAME + ".\n\n" +
      "We have successfully received your application and CV. Our team will review your profile. " +
      "If your experience matches the role requirements, we may contact you regarding the next steps.\n\n" +
      "Please note that submitting an application does not guarantee an interview or employment.\n\n" +
      "Best regards,\nRecruitment Team\n" + CAREERS_COMPANY_NAME + "\n" +
      "https://www.odravikresourcing.com/";

    const candidateHtml =
      '<p>Dear ' + safeName + ',</p>' +
      '<p>Thank you for applying for the <strong>' + safeJob + '</strong> position at ' +
      CAREERS_COMPANY_NAME + '.</p>' +
      '<p>We have successfully received your application and CV. Our team will review your profile. ' +
      'If your experience matches the role requirements, we may contact you regarding the next steps.</p>' +
      '<p>Please note that submitting an application does not guarantee an interview or employment.</p>' +
      '<p>Best regards,<br>Recruitment Team<br>' + CAREERS_COMPANY_NAME +
      '<br><a href="https://www.odravikresourcing.com/">www.odravikresourcing.com</a></p>';

    MailApp.sendEmail({
      to: applicantEmail,
      subject: candidateSubject,
      body: candidateBody,
      htmlBody: candidateHtml,
      name: CAREERS_COMPANY_NAME + " Recruitment"
    });

    return jsonResponse({ ok: true });
  } catch (error) {
    console.error("Careers email notification failed: " + (error && error.message ? error.message : error));
    return jsonResponse({
      ok: false,
      error: "The email notification could not be sent. The application may still be saved."
    });
  }
}

function allowEmailNotification(email) {
  const digest = Utilities.computeDigest(
    Utilities.DigestAlgorithm.SHA_256,
    email.toLowerCase(),
    Utilities.Charset.UTF_8
  );
  const key = "careers_email_" + digest.map(function(byte) {
    const value = (byte < 0 ? byte + 256 : byte).toString(16);
    return value.length === 1 ? "0" + value : value;
  }).join("");

  const cache = CacheService.getScriptCache();
  const current = Number(cache.get(key) || "0");
  if (current >= CAREERS_MAX_EMAILS_PER_HOUR) return false;

  cache.put(key, String(current + 1), CAREERS_RATE_LIMIT_SECONDS);
  return true;
}

function cleanText(value, maxLength) {
  return String(value || "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, maxLength);
}

function cleanEmail(value) {
  return cleanText(value, 254).toLowerCase();
}

function escapeHtml(value) {
  return String(value || "").replace(/[&<>"']/g, function(character) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[character];
  });
}

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}
