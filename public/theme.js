// Shared look helpers for both screens.
// Christmas: falling snow. New Year's: falling confetti and sparkles.
window.BingoTheme = {
  current: null,
  apply(theme) {
    if (theme === this.current) return;
    this.current = theme;
    const root = document.documentElement;
    root.classList.toggle('theme-christmas', theme === 'christmas');
    root.classList.toggle('theme-newyear', theme === 'newyear');

    document.getElementById('snow')?.remove();
    if (theme !== 'christmas' && theme !== 'newyear') return;

    const layer = document.createElement('div');
    layer.id = 'snow';
    layer.setAttribute('aria-hidden', 'true');
    const confettiColors = ['#ffd166', '#f8f9fa', '#c0a062', '#ff70a6', '#70d6ff'];
    for (let i = 0; i < 40; i++) {
      const f = document.createElement('span');
      if (theme === 'christmas') {
        f.textContent = Math.random() < 0.5 ? '❄' : '•';
        f.style.fontSize = `${8 + Math.random() * 14}px`;
      } else if (Math.random() < 0.3) {
        f.textContent = '✦';
        f.style.color = '#ffd166';
        f.style.fontSize = `${8 + Math.random() * 10}px`;
      } else {
        f.className = 'confetti';
        f.style.background = confettiColors[Math.floor(Math.random() * confettiColors.length)];
      }
      f.style.left = `${Math.random() * 100}%`;
      f.style.animationDuration = `${7 + Math.random() * 9}s`;
      f.style.animationDelay = `${-Math.random() * 16}s`;
      f.style.opacity = `${0.4 + Math.random() * 0.6}`;
      layer.appendChild(f);
    }
    document.body.prepend(layer);
  },
};
