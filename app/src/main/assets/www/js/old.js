// A phone with a very old WebView can't read the rest of the app. This file can be read by all of them, and says what to do.
window.addEventListener('error', function () {
  if (window.beamlyBack) return;
  var n = document.getElementById('none'), o = document.getElementById('open');
  document.body.setAttribute('data-edits', 'none'); n.innerHTML = '<b>Beamly can\u2019t start</b>Update \u201cAndroid System WebView\u201d and Chrome in the Play Store, then open Beamly again.'; n.style.display = 'block'; o.style.display = 'none';
});
