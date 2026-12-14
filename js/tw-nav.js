(function () {
  function close(except) {
    document.querySelectorAll('.tw-nav-dd.tw-open').forEach(function (dd) {
      if (dd === except) return;
      dd.classList.remove('tw-open');
      dd.querySelector('.tw-nav-dd-toggle').setAttribute('aria-expanded', 'false');
    });
  }
  document.addEventListener('click', function (e) {
    var toggle = e.target.closest('.tw-nav-dd-toggle');
    if (toggle) {
      var dd = toggle.closest('.tw-nav-dd');
      var open = !dd.classList.contains('tw-open');
      close(dd);
      dd.classList.toggle('tw-open', open);
      toggle.setAttribute('aria-expanded', String(open));
      return;
    }
    if (!e.target.closest('.tw-nav-dd')) close();
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Escape') return;
    var dd = document.querySelector('.tw-nav-dd.tw-open');
    if (!dd) return;
    close();
    dd.querySelector('.tw-nav-dd-toggle').focus();
  });
})();
