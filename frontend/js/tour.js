export function setupTour() {
  if (document.cookie.split('; ').includes('aegisflow_analysis_hints=seen')) return;
  const hints = document.getElementById('hints');
  hints.hidden = false;
  const targets = ['scenarios','attack','defenses'].map(id => document.getElementById(id));
  function finish() {
    hints.hidden = true;
    for (const el of targets) el.classList.remove('hint-target');
    document.cookie = 'aegisflow_analysis_hints=seen; Max-Age=31536000; Path=/; SameSite=Lax' +
      (location.protocol === 'https:' ? '; Secure' : '');
  }
  targets.forEach(el => el.classList.add('hint-target'));
  document.getElementById('skip').onclick = () => { finish(); targets[0].firstChild.focus(); };
  targets[2].addEventListener('change',finish,{once:true});
}
