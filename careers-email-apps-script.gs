/**
 * Odravik Resourcing — Careers email notifications.
 * Deploy as a Web App: Execute as Me; Who has access: Anyone.
 * This receives application details only. CVs remain in private Supabase Storage.
 */

function doGet() {
  return ContentService.createTextOutput("Odravik Careers email notifications ready.");
}

function doPost(e) {
  try {
    var data = (e && e.parameter) ? e.parameter : {};

    // Ignore bot submissions that fill the hidden honeypot field.
    if (String(data.website || "").trim() !== "") {
      return jsonResponse({ok:true});
    }

    var name = cleanText(data.applicant_name, 150);
    var email = cleanText(data.applicant_email, 254).toLowerCase();
    var phone = cleanText(data.applicant_phone, 30);
    var job = cleanText(data.job_title, 180);

    if (!name || !email || !phone || !job || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return jsonResponse({ok:false,error:"Missing or invalid application details."});
    }

    MailApp.sendEmail({
      to:"careers@odravikresourcing.com",
      bcc:"shubham.behal@odravikresourcing.com",
      subject:"New Careers Application – " + name + " | " + job,
      body:"A new application has been submitted.\n\nName: " + name +
        "\nEmail: " + email +
        "\nPhone: " + phone +
        "\nRole: " + job +
        "\n\nThe CV is stored in the private Supabase candidate-cvs bucket. Review the application and download the CV in the Odravik Careers Admin Dashboard.",
      replyTo:email,
      name:"Odravik Resourcing Careers"
    });

    MailApp.sendEmail({
      to:email,
      subject:"Application Received – Odravik Resourcing",
      body:"Dear " + name + ",\n\nThank you for applying for the " + job +
        " position at Odravik Resourcing. We have received your application and CV. " +
        "Our team will review your profile and contact you if your experience matches the role requirements.\n\n" +
        "Submitting an application does not guarantee an interview or employment.\n\n" +
        "Best regards,\nRecruitment Team\nOdravik Resourcing\nhttps://www.odravikresourcing.com/",
      name:"Odravik Resourcing Recruitment"
    });

    return jsonResponse({ok:true});
  } catch (err) {
    console.error(err);
    return jsonResponse({ok:false,error:"Email notification could not be sent."});
  }
}

function cleanText(value, maxLength) {
  return String(value || "").replace(/[\u0000-\u001F\u007F]/g, " ").trim().slice(0, maxLength);
}

function jsonResponse(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}