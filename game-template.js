const templateToolbar = document.querySelector('[data-game-menu-toggle]');
if (templateToolbar) {
  const button = document.getElementById(templateToolbar.dataset.gameMenuToggle);
  const menu = document.getElementById(button.getAttribute('aria-controls'));
  if (button.hasAttribute('data-direct-toggle')) {
    button.addEventListener('click', () => {
      menu.hidden = !menu.hidden;
      button.setAttribute('aria-expanded', String(!menu.hidden));
      button.textContent = menu.hidden ? '메뉴 펼치기 ▾' : '메뉴 접기 ▴';
    });
  }
  if (templateToolbar.dataset.gameMenuDefault !== 'open') {
    const compactMenu = matchMedia('(max-width: 819px) and (orientation: portrait), (max-width: 639px)');
    function syncGameMenu() {
      if (menu.hidden !== compactMenu.matches) button.click();
    }
    syncGameMenu();
    compactMenu.addEventListener('change', syncGameMenu);
  }
}
