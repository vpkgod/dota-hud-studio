// Интерактивный магазин Dota 2 для вкладки «Иконки предметов»:
// точные разделы и порядок предметов из scripts/shops.txt, переключение «Основные / Улучшения»
// прямо внутри магазина и клик по любому предмету для выбора слева.
// Вкладки строятся лениво при первом открытии, клики обрабатываются одним делегированным слушателем.
import { button, h } from './dom.js';
import { t } from './i18n.js';
import { game } from './preview-shop.js';

const itemPath = (name) => `panorama/images/items/${name}_png.png`;

export function createItemsShop({ host, shop, ui, controls, onPick, onTabChange }) {
  const byPath = new Map(controls.map((c) => [c.preview, c]));
  const byId = new Map(controls.map((c) => [c.id, c]));
  const buttons = new Map();
  const builtTabs = new Set();
  const tabButtons = {};
  const tabBodies = {};
  let mounted = false;
  let activeTab = 'basics';
  let selectedId = controls[0]?.id || null;
  let selectedNode = null;
  let lastValues = null;
  let lastImageUrl = null;
  let lastComparing = false;

  const searchInput = h('input', {
    type: 'search',
    class: 'dota-shop-search-input',
    placeholder: t('Поиск'),
    'aria-label': t('Поиск в магазине'),
  });
  const searchHint = h('span', { class: 'dota-shop-search-hint', hidden: true });
  const searchBox = h('div', { class: 'dota-shop-search-box' },
    h('i', { class: 'dota-shop-search-ic', style: { backgroundImage: `url('${game(ui.shopSearch)}')` } }),
    searchInput,
    searchHint,
  );

  const tabsBar = h('div', { class: 'dota-shop-tabs', role: 'tablist', 'aria-label': t('Вкладка магазина') });
  const body = h('div', { class: 'dota-shop-body' });

  // Один обработчик клика на весь магазин вместо 186 отдельных.
  body.addEventListener('click', (event) => {
    const itemBtn = event.target.closest('.dota-shop-item');
    if (itemBtn?.dataset.itemId) onPick(itemBtn.dataset.itemId);
  });

  function makeItem(name) {
    const control = byPath.get(itemPath(name));
    if (!control) return null;
    const origSrc = game(control.preview);
    const value = lastValues?.[control.id];
    const src = (!lastComparing && value && lastImageUrl) ? lastImageUrl(value.id) : origSrc;
    const img = h('img', { src, alt: control.label, draggable: 'false', decoding: 'async' });
    const node = h('button', {
      type: 'button',
      class: value ? 'dota-shop-item is-changed' : 'dota-shop-item',
      title: control.label,
      'aria-label': control.label,
      'aria-pressed': String(control.id === selectedId),
      data: { itemId: control.id },
    }, img);
    if (control.id === selectedId) selectedNode = node;
    buttons.set(control.id, { node, img, control, origSrc });
    return node;
  }

  function makeSection(sec) {
    const items = sec.items.map(makeItem).filter(Boolean);
    return h('div', { class: 'dota-shop-section' },
      h('h3', { class: 'dota-shop-sec-title', text: sec.title }),
      h('div', { class: 'dota-shop-grid' }, items),
    );
  }

  function ensureTabBuilt(tabName) {
    if (builtTabs.has(tabName)) return;
    builtTabs.add(tabName);
    const sections = shop[tabName] || [];
    const col = (odd) => h('div', { class: 'dota-shop-col' },
      sections.filter((_, i) => i % 2 === odd).map(makeSection));
    tabBodies[tabName].append(col(0), col(1));
  }

  [['basics', t('Основные')], ['upgrades', t('Улучшения')]].forEach(([tabName, label]) => {
    const btn = button('dota-shop-tab', label, () => {
      setTab(tabName);
      onTabChange?.(tabName);
    }, { role: 'tab', 'aria-selected': String(tabName === activeTab), data: { shopTab: tabName } });
    tabButtons[tabName] = btn;
    tabsBar.append(btn);
    const pane = h('div', {
      class: `dota-shop-pane dota-shop-pane-${tabName}`,
      data: { shopPane: tabName },
      hidden: tabName !== activeTab,
    });
    tabBodies[tabName] = pane;
    body.append(pane);
  });

  function applySearch() {
    const words = searchInput.value.trim().toLowerCase().split(/\s+/).filter(Boolean);
    if (!words.length) {
      buttons.forEach(({ node }) => { node.classList.remove('is-dim', 'is-match'); });
      searchHint.hidden = true;
      return;
    }
    let inCurrent = 0;
    let inOther = 0;
    const otherTab = activeTab === 'basics' ? 'upgrades' : 'basics';
    for (const control of controls) {
      const match = words.every((w) => control.search.toLowerCase().includes(w));
      const entry = buttons.get(control.id);
      if (entry) {
        entry.node.classList.toggle('is-dim', !match);
        entry.node.classList.toggle('is-match', match);
      }
      if (match) {
        if (control.shop_tab === activeTab) inCurrent += 1;
        else if (control.shop_tab === otherTab) inOther += 1;
      }
    }
    if (!inCurrent && inOther) {
      setTab(otherTab, { keepSearch: true });
      onTabChange?.(otherTab);
      return;
    }
    searchHint.hidden = false;
    searchHint.textContent = String(inCurrent + inOther);
  }

  searchInput.addEventListener('input', applySearch);

  function mount() {
    if (mounted) return;
    mounted = true;
    ensureTabBuilt(activeTab);
    const win = h('div', { class: 'dota-shop-win' },
      h('div', { class: 'dota-shop-head' }, searchBox),
      tabsBar,
      body,
    );
    host.replaceChildren(win);
  }

  function setTab(tabName, { keepSearch = false } = {}) {
    if (tabName !== 'basics' && tabName !== 'upgrades') return;
    activeTab = tabName;
    if (mounted) ensureTabBuilt(tabName);
    Object.entries(tabButtons).forEach(([name, btn]) => {
      btn.setAttribute('aria-selected', String(name === tabName));
    });
    Object.entries(tabBodies).forEach(([name, pane]) => {
      pane.hidden = name !== tabName;
    });
    if (mounted && !keepSearch && searchInput.value) applySearch();
  }

  function setSelected(controlId, { switchTab = true } = {}) {
    selectedId = controlId;
    const control = byId.get(controlId);
    if (switchTab && control && control.shop_tab && control.shop_tab !== activeTab) {
      setTab(control.shop_tab);
    }
    if (selectedNode) selectedNode.setAttribute('aria-pressed', 'false');
    selectedNode = buttons.get(controlId)?.node || null;
    if (selectedNode) selectedNode.setAttribute('aria-pressed', 'true');
  }

  function sync(values, imageUrl, { comparing = false } = {}) {
    lastValues = values;
    lastImageUrl = imageUrl;
    lastComparing = comparing;
    if (!mounted) return;
    buttons.forEach(({ node, img, origSrc }, id) => {
      const value = values[id];
      node.classList.toggle('is-changed', Boolean(value));
      const src = (!comparing && value) ? imageUrl(value.id) : origSrc;
      if (img.src !== src) img.src = src;
    });
  }

  return {
    mount,
    setTab,
    setSelected,
    sync,
    getTab: () => activeTab,
  };
}
