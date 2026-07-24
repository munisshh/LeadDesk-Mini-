(function () {
  var form = document.getElementById('lead-form');
  if (!form) return;

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

  var rules = {
    name: function (v) {
      return v.trim().length >= 2 && v.trim().length <= 100;
    },
    email: function (v) {
      return EMAIL_RE.test(v.trim());
    },
    budgetRange: function (v) {
      return v.trim().length > 0;
    },
    message: function (v) {
      return v.trim().length >= 10 && v.trim().length <= 2000;
    },
  };

  var messages = {
    name: 'Enter a name between 2 and 100 characters.',
    email: 'Enter a valid email address.',
    budgetRange: 'Choose one of the listed budget ranges.',
    message: 'Message must be between 10 and 2000 characters.',
  };

  function fieldEl(name) {
    return form.querySelector('[data-field="' + name + '"]');
  }

  function setError(name, hasError) {
    var wrap = fieldEl(name);
    if (!wrap) return;
    wrap.classList.toggle('has-error', hasError);
    var err = wrap.querySelector('.error');
    if (err) err.textContent = hasError ? messages[name] : '';
  }

  function validateField(name) {
    var input = form.elements[name];
    if (!input) return true;
    var ok = rules[name](input.value || '');
    setError(name, !ok);
    return ok;
  }

  Object.keys(rules).forEach(function (name) {
    var input = form.elements[name];
    if (!input) return;
    input.addEventListener('blur', function () {
      validateField(name);
    });
    input.addEventListener('input', function () {
      if (fieldEl(name).classList.contains('has-error')) validateField(name);
    });
  });

  form.addEventListener('submit', function (e) {
    var allOk = true;
    Object.keys(rules).forEach(function (name) {
      if (!validateField(name)) allOk = false;
    });
    if (!allOk) {
      e.preventDefault();
      var firstError = form.querySelector('.field.has-error');
      if (firstError) firstError.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  });
})();
