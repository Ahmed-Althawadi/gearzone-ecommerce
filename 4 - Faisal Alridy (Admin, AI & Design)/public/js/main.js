// public/js/main.js
// Browser-side code: modals, menus, image gallery, client-side validation.
(function () {
  'use strict';

  // ------------------------------------------------------------------
  // 1) Login / Register modals (open with data-open-modal="id")
  // ------------------------------------------------------------------
  document.querySelectorAll('[data-open-modal]').forEach(function (btn) {
    btn.addEventListener('click', function (e) {
      e.preventDefault();
      document.querySelectorAll('dialog[open]').forEach(function (d) { d.close(); });
      var modal = document.getElementById(btn.getAttribute('data-open-modal'));
      if (modal) modal.showModal();
    });
  });
  document.querySelectorAll('[data-close-modal]').forEach(function (btn) {
    btn.addEventListener('click', function () { btn.closest('dialog').close(); });
  });
  // click outside the modal box closes it
  document.querySelectorAll('dialog.modal').forEach(function (d) {
    d.addEventListener('click', function (e) { if (e.target === d) d.close(); });
  });

  // ------------------------------------------------------------------
  // 2) Header: user dropdown + mobile menu + close alerts
  // ------------------------------------------------------------------
  var dropdown = document.querySelector('.dropdown');
  if (dropdown) {
    dropdown.querySelector('.dropdown-btn').addEventListener('click', function () { dropdown.classList.toggle('open'); });
    document.addEventListener('click', function (e) { if (!dropdown.contains(e.target)) dropdown.classList.remove('open'); });
  }
  var menuToggle = document.getElementById('menuToggle');
  if (menuToggle) {
    menuToggle.addEventListener('click', function () { document.getElementById('userNav').classList.toggle('open'); });
  }
  document.querySelectorAll('.alert-close').forEach(function (b) {
    b.addEventListener('click', function () { b.parentElement.remove(); });
  });

  // Ask "are you sure?" before delete / cancel forms
  document.querySelectorAll('.confirm-form').forEach(function (form) {
    form.addEventListener('submit', function (e) {
      if (!window.confirm(form.getAttribute('data-confirm') || 'Are you sure?')) e.preventDefault();
    });
  });

  // ------------------------------------------------------------------
  // 3) Product page: image gallery (click a thumbnail to show it big)
  // ------------------------------------------------------------------
  var mainImage = document.getElementById('mainImage');
  document.querySelectorAll('.thumb').forEach(function (t) {
    t.addEventListener('click', function () {
      mainImage.src = t.getAttribute('data-src');
      document.querySelectorAll('.thumb').forEach(function (x) { x.classList.remove('active'); });
      t.classList.add('active');
    });
  });

  // ------------------------------------------------------------------
  // 4) SECURITY: client-side form validation (the server checks again!)
  // ------------------------------------------------------------------
  function fieldMessage(input) {
    var v = input.validity;
    if (v.valueMissing) return 'This field is required.';
    if (v.typeMismatch && input.type === 'email') return 'Enter a valid email address.';
    if (v.tooShort) return 'Must be at least ' + input.minLength + ' characters.';
    if (v.tooLong) return 'Must be at most ' + input.maxLength + ' characters.';
    if (v.rangeUnderflow) return 'Must be at least ' + input.min + '.';
    if (v.rangeOverflow) return 'Must be at most ' + input.max + '.';
    if (v.patternMismatch) {
      if (input.type === 'tel') return 'Use a Saudi number like 05XXXXXXXX.';
      return input.title || 'Invalid format.';
    }
    if (v.customError) return input.validationMessage;
    return input.validationMessage;
  }

  function checkField(input) {
    // "confirm password" must match the other password field
    var matchName = input.getAttribute('data-match');
    if (matchName) {
      var other = input.form.querySelector('[name="' + matchName + '"]');
      input.setCustomValidity(other && other.value !== input.value ? 'Passwords do not match.' : '');
    }
    var old = input.parentElement.querySelector('.field-error');
    if (old) old.remove();
    if (!input.checkValidity()) {
      input.classList.add('invalid');
      var msg = document.createElement('span');
      msg.className = 'field-error';
      msg.textContent = fieldMessage(input);
      input.insertAdjacentElement('afterend', msg);
      return false;
    }
    input.classList.remove('invalid');
    return true;
  }

  document.querySelectorAll('form.validate-form').forEach(function (form) {
    var fields = form.querySelectorAll('input:not([type=hidden]):not([type=radio]), select, textarea');
    fields.forEach(function (f) {
      f.addEventListener('blur', function () { checkField(f); });
      f.addEventListener('input', function () { if (f.classList.contains('invalid')) checkField(f); });
    });
    form.addEventListener('submit', function (e) {
      var ok = true;
      fields.forEach(function (f) { if (!checkField(f)) ok = false; });
      var radios = form.querySelectorAll('input[type=radio][required]');
      radios.forEach(function (r) { if (!form.querySelector('input[name="' + r.name + '"]:checked')) { ok = false; alert('Please choose a rating.'); } });
      if (!ok) {
        e.preventDefault();
        var first = form.querySelector('.invalid');
        if (first) first.focus();
      }
    });
  });
})();
