export function setupShortcuts(click,playing,close) {
  document.addEventListener('keydown',e => {
    if (document.getElementById('workspace').hidden || e.repeat || e.isComposing) return;
    if (e.key === 'Escape') { close(); return; }
    if (e.ctrlKey && e.key === 'Enter') { e.preventDefault(); click('run'); return; }
    if (e.altKey || e.metaKey || e.ctrlKey || e.target.closest('input,textarea,select,[contenteditable="true"]')) return;
    if (e.key === ' ' && !e.target.closest('button,summary,[role="button"]')) {
      e.preventDefault(); click(playing() ? 'pause' : 'play');
    } else if (['ArrowLeft','ArrowRight'].includes(e.key)) {
      e.preventDefault(); click(e.key === 'ArrowLeft' ? 'back' : 'forward');
    } else if (e.key === '?') click('keys');
  });
}
