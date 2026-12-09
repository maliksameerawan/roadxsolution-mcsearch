/* Login page: Log In / Sign Up tabs. */
function showTab(which) {
  var paneLogin = document.getElementById('pane-login');
  var paneSignup = document.getElementById('pane-signup');
  if (paneLogin) paneLogin.classList.toggle('hidden', which !== 'login');
  if (paneSignup) paneSignup.classList.toggle('hidden', which !== 'signup');
  var tabLogin = document.getElementById('tab-login');
  var tabSignup = document.getElementById('tab-signup');
  if (tabLogin) tabLogin.className = which === 'login' ? 'active' : '';
  if (tabSignup) tabSignup.className = which === 'signup' ? 'active' : '';
}
document.querySelectorAll('[data-tab]').forEach(function (btn) {
  btn.addEventListener('click', function () { showTab(btn.dataset.tab); });
});

/* Login page: Log In / Sign Up tabs. */
function showTab(which) {
  var paneLogin = document.getElementById('pane-login');
  var paneSignup = document.getElementById('pane-signup');
  if (paneLogin) paneLogin.classList.toggle('hidden', which !== 'login');
  if (paneSignup) paneSignup.classList.toggle('hidden', which !== 'signup');
  var tabLogin = document.getElementById('tab-login');
  var tabSignup = document.getElementById('tab-signup');
  if (tabLogin) tabLogin.className = which === 'login' ? 'active' : '';
  if (tabSignup) tabSignup.className = which === 'signup' ? 'active' : '';
}
document.querySelectorAll('[data-tab]').forEach(function (btn) {
  btn.addEventListener('click', function () { showTab(btn.dataset.tab); });
});
/* The public header links "Sign Up" to /login?tab=signup — open that
   tab on load so the link lands on the sign-up form, not the login form. */
(function () {
  var params = new URLSearchParams(window.location.search);
  if (params.get('tab') === 'signup') showTab('signup');
})();
/* Show/hide password toggle (login + sign-up panes). No inline handlers:
   the button sits in .pw-wrap next to its input. */
document.querySelectorAll('.pw-toggle').forEach(function (btn) {
  btn.addEventListener('click', function () {
    var input = btn.parentElement && btn.parentElement.querySelector('input');
    if (!input) return;
    var show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    btn.textContent = show ? 'Hide' : 'Show';
    btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    input.focus();
  });
});
