document.querySelectorAll('.menu-toggle').forEach(button=>{button.addEventListener('click',()=>{const nav=document.querySelector('.nav');const open=nav.classList.toggle('open');button.setAttribute('aria-expanded',String(open));button.textContent=open?'×':'☰'})});
document.querySelectorAll('#year').forEach(el=>el.textContent=new Date().getFullYear());

const form = document.querySelector('#contact-form');

if (form) {
  const endpoint = 'https://script.google.com/macros/s/AKfycbzSGJT5ylatMuFK3dPpA3_i6fDhEULWF8_8_0rg4jEnPkhdSb3ZEkP4G_1-DrNH9iABSw/exec';

  const iframe = document.createElement('iframe');
  iframe.name = 'contact-form-response';
  iframe.style.display = 'none';
  document.body.appendChild(iframe);

  let submitted = false;

  form.action = endpoint;
  form.method = 'POST';
  form.target = iframe.name;

  const submitButton = form.querySelector('button[type="submit"]');
  const statusMessage = form.querySelector('.fine-print');

  iframe.addEventListener('load', () => {
    if (submitted) {
      if (statusMessage) {
        statusMessage.textContent =
          'Thank you! Your enquiry has been submitted.';
      }

      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = 'Enquiry Submitted';
      }

      form.reset();
      submitted = false;
    }
  });

  form.addEventListener('submit', () => {
    submitted = true;

    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Sending...';
    }

    if (statusMessage) {
      statusMessage.textContent = 'Submitting your enquiry...';
    }
  });
}

const networkForm=document.querySelector('#network-form');
if(networkForm){networkForm.addEventListener('submit',e=>{e.preventDefault();const d=new FormData(networkForm);const subject=encodeURIComponent('Researcher / Recruiter Network Registration');const body=encodeURIComponent(`Name: ${d.get('name')}\nEmail: ${d.get('email')}\nPhone: ${d.get('phone')||'Not provided'}\nLocation: ${d.get('location')}\nCategory: ${d.get('category')}\nExperience: ${d.get('experience')}\nProfile: ${d.get('profile')||'Not provided'}\n\nExpertise / Experience:\n${d.get('expertise')}\n\nConsent: ${d.get('consent')?'Confirmed':'Not confirmed'}`);window.location.href=`mailto:shubham.behal@odravikresourcing.com?subject=${subject}&body=${body}`})}

// Preselect the service in the contact enquiry form when a service CTA is used.
(function(){const params=new URLSearchParams(window.location.search);const service=params.get("service");if(!service)return;const select=document.querySelector("#contact-form select[name=type]");if(select){const option=document.createElement("option");option.value=service;option.textContent=service;option.selected=true;select.appendChild(option);}})();


// SECURE JOB SEEKER PROFILE SUBMISSION
const jobSeekerForm = document.querySelector('#job-seeker-form');
if (jobSeekerForm) {
  jobSeekerForm.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!jobSeekerForm.reportValidity()) return;

    const submitButton = jobSeekerForm.querySelector('button[type="submit"]');
    const status = document.querySelector('#job-seeker-status');
    const originalLabel = submitButton ? submitButton.textContent : 'Submit Profile & CV';
    if (submitButton) {
      submitButton.disabled = true;
      submitButton.textContent = 'Submitting securely...';
    }
    if (status) status.textContent = 'Uploading your profile and CV securely. Please keep this page open.';

    try {
      const response = await fetch('/api/candidates', {
        method: 'POST',
        body: new FormData(jobSeekerForm),
        credentials: 'same-origin'
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || 'Your profile could not be submitted. Please try again.');
      jobSeekerForm.reset();
      if (status) status.textContent = 'Thank you. Your profile and CV have been submitted successfully to Odravik Resourcing.';
    } catch (error) {
      if (status) status.textContent = error.message || 'Something went wrong. Please try again later.';
    } finally {
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalLabel;
      }
    }
  });
}
