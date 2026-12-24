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


// JOB SEEKER PROFILE FORM
const jobSeekerForm = document.querySelector('#job-seeker-form');
if (jobSeekerForm) {
  jobSeekerForm.addEventListener('submit', (event) => {
    event.preventDefault();
    if (!jobSeekerForm.reportValidity()) return;

    const data = new FormData(jobSeekerForm);
    const fields = [
      ['Name', data.get('name')],
      ['Email', data.get('email')],
      ['Phone', data.get('phone')],
      ['Location', data.get('location')],
      ['Total experience', data.get('experience')],
      ['Current / most recent role', data.get('current_role') || 'Not provided'],
      ['Preferred role(s)', data.get('preferred_role')],
      ['Preferred industry', data.get('industry')],
      ['LinkedIn profile', data.get('linkedin') || 'Not provided'],
      ['CV / portfolio link', data.get('cv_link') || 'Not provided'],
      ['Professional summary', data.get('summary') || 'Not provided'],
      ['Consent', data.get('consent') ? 'Confirmed' : 'Not confirmed']
    ];

    const subject = encodeURIComponent('Job Seeker Profile – ' + data.get('name'));
    const body = encodeURIComponent(
      'Job Seeker Profile\n\n' +
      fields.map(([label, value]) => label + ': ' + value).join('\n') +
      '\n\nPlease find my CV attached or review the CV link shared above.'
    );

    const status = document.querySelector('#job-seeker-status');
    if (status) {
      status.textContent = 'Your email draft is opening. Please review the details and attach your CV before sending.';
    }

    window.location.href = 'mailto:shubham.behal@odravikresourcing.com?subject=' + subject + '&body=' + body;
  });
}
