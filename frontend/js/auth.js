import { api } from './api.js';

const form = document.querySelector('form');
const signup = form.id === 'signup';
const fields = [...form.querySelectorAll('input, select')];
const submit = form.querySelector('[type=submit]');
const idleLabel = submit.textContent;
const formError = document.querySelector('#form-error');
const loginError = 'Invalid username or password.';

function passwordChecks(value) {
  return [
    [Array.from(value).length >= 8, '8 characters'],
    [/\p{L}/u.test(value), 'a letter'],
    [/\p{Nd}/u.test(value), 'a number'],
  ];
}

function validate(field) {
  const value = field.value;
  if (!value) return signup ? 'Complete this field.' : loginError;
  if (!signup) return '';
  switch (field.name) {
    case 'username':
      return /^[A-Za-z0-9_]{3,20}$/.test(value) ? '' : 'Use 3–20 letters, numbers, or underscores.';
    case 'email':
      return field.validity.typeMismatch ? 'Enter a valid email address.' : '';
    case 'password':
      return passwordChecks(value).every(([ok]) => ok) ? '' : 'Include each password requirement below.';
    case 'confirm_password':
      return value === form.elements.password.value ? '' : 'Passwords must match.';
    default:
      return '';
  }
}

function fieldError(field, message) {
  field.setAttribute('aria-invalid', String(Boolean(message)));
  document.getElementById(field.name + '-error').textContent = message ? '⚠ ' + message : '';
}

for (const button of form.querySelectorAll('[data-toggle]')) {
  button.addEventListener('click', () => {
    const field = document.getElementById(button.dataset.toggle);
    const show = field.type === 'password';
    field.type = show ? 'text' : 'password';
    button.textContent = show ? 'Hide' : 'Show';
    button.setAttribute('aria-label', button.textContent + ' ' + field.labels[0].textContent.toLowerCase());
  });
}

form.addEventListener('input', ({ target }) => {
  if (!fields.includes(target)) return;
  fieldError(target, '');
  formError.textContent = '';
  if (signup && target.name === 'password') {
    const missing = passwordChecks(target.value).filter(([ok]) => !ok).map(([, label]) => label);
    document.querySelector('#strength').textContent = missing.length
      ? 'Still needed: ' + missing.join(', ') + '.'
      : '✓ Password meets all requirements.';
    if (form.elements.confirm_password.value) {
      fieldError(form.elements.confirm_password, validate(form.elements.confirm_password));
    }
  }
});

form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (submit.disabled) return;
  formError.textContent = '';
  for (const field of fields) fieldError(field, validate(field));
  const first = fields.find(field => field.getAttribute('aria-invalid') === 'true');
  if (first) {
    first.focus();
    return;
  }
  submit.disabled = true;
  submit.textContent = signup ? 'Creating account...' : 'Logging in...';
  try {
    await api('/api/auth/' + form.id, {
      method: 'POST', body: Object.fromEntries(new FormData(form)),
    });
    location.replace(signup ? '/login?created=1' : '/app');
  } catch (error) {
    if (!signup) {
      fieldError(form.elements.username, loginError);
      form.elements.password.setAttribute('aria-invalid', 'true');
    } else if (error.status === 409) {
      for (const field of [form.elements.username, form.elements.email]) {
        fieldError(field, 'Username or email already in use.');
      }
    } else if (Array.isArray(error.detail)) {
      for (const issue of error.detail) {
        const field = form.elements.namedItem(issue.loc.at(-1));
        if (fields.includes(field)) fieldError(field, issue.msg);
      }
    }
    const invalid = fields.find(field => field.getAttribute('aria-invalid') === 'true');
    if (!invalid) formError.textContent = '⚠ Could not create your account. Try again.';
    (invalid || formError).focus();
    submit.disabled = false;
    submit.textContent = idleLabel;
  }
});

if (!signup && new URLSearchParams(location.search).get('created') === '1') {
  document.querySelector('#notice').textContent = '✓ Account created. Log in to continue.';
}
submit.disabled = false;
