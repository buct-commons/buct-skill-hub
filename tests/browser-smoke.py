"""Serve the build on loopback and test a real browser (no browser extensions or remote services)."""
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Event, Thread
import argparse
import json
import os
import subprocess

PAGE = '''<!doctype html><meta charset="utf-8"><iframe id="app" style="width:1088px;height:800px"></iframe><script>
const frame = document.getElementById('app');
const expected = __BUCT_EXPECTED__;
const report = (result) => fetch('/__report', {method: 'POST', body: JSON.stringify(result)});
const checks = [];
const assert = (ok, label) => { if (!ok) throw Error(label); checks.push(label); };
const waitFor = async (condition, label = 'browser state') => {
  for (let i = 0; i < 80; i++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw Error('timed out waiting for ' + label + ' at ' + frame.contentWindow.location.pathname);
};
const checkStaticNavigation = async () => {
  const noScript = document.createElement('iframe');
  noScript.setAttribute('sandbox', 'allow-same-origin');
  noScript.src = '/';
  document.body.append(noScript);
  try {
    await waitFor(() => noScript.contentDocument?.querySelector('.card-link[href="/skills/find-buct-skill/"]'), 'static catalog');
    noScript.contentDocument.querySelector('.card-link[href="/skills/find-buct-skill/"]').click();
    await waitFor(() => noScript.contentDocument?.querySelector('.detail-heading h1'), 'static detail route');
    assert(noScript.contentDocument.querySelector('.install-zip a[download]'), 'catalog links and ZIP download remain usable when scripts are disabled');
    if (expected.hasLicense) {
      noScript.src = '/skills/buct-auth/#reference-license.txt';
      await waitFor(() => noScript.contentDocument?.querySelector('.reference-file[open] [id="reference-license.txt"]'), 'static license deep link');
      assert(true, 'a direct reference link reveals its collapsed file without JavaScript');
    }
  } finally { noScript.remove(); }
};
let stage = 0;
let initialHeader;
const testStage = async () => {
  const win = frame.contentWindow, doc = frame.contentDocument;
  const query = (selector) => doc.querySelector(selector);
  const columns = () => win.getComputedStyle(query('.skill-grid')).gridTemplateColumns.split(' ').length;
  const cards = () => [...doc.querySelectorAll('.skill-card .card-link')].map(a => a.textContent);
  const navigate = async (action, path) => {
    const oldMain = query('main');
    action();
    await waitFor(() => frame.contentWindow.location.pathname === path && query('main') !== oldMain, 'client navigation to ' + path);
    if (frame.contentDocument !== doc || query('header') !== initialHeader) throw Error('route replaced the live document or site header: ' + path);
  };
  const clickPath = (path) => {
    const link = query(`a[href="${path}"]`) || Object.assign(doc.createElement('a'), {href: path});
    if (!link.isConnected) doc.body.append(link);
    link.click();
  };
  try {
    if (stage <= 3) await waitFor(() => query('main astro-island:not([ssr])'));
    if (stage === 0) {
      initialHeader = query('header');
      const transitionLog = [];
      const recordTransition = (phase) => {
        const markedCard = query('.skill-card[data-skill-transition]');
        const markedDetail = query('.detail-heading[data-skill-transition]');
        transitionLog.push({
          phase,
          card: Boolean(markedCard),
          detail: Boolean(markedDetail),
          cardName: markedCard ? win.getComputedStyle(markedCard).viewTransitionName : '',
          detailName: markedDetail ? win.getComputedStyle(markedDetail).viewTransitionName : '',
          path: win.location.pathname
        });
      };
      doc.addEventListener('astro:before-preparation', () => recordTransition('before-preparation'));
      doc.addEventListener('astro:after-swap', () => recordTransition('after-swap'));
      assert(cards().length === expected.count && cards().includes('投稿并分享 BUCT Skill') && cards().includes('查找并使用 BUCT Skill') && columns() === 2 && Boolean(query('.search-glass[data-glass-host]')), 'desktop layout and genuine glass search');
      assert(query('.hero-actions a[href="/guide/#agent-discovery"]') && query('.hero-actions a[href="/contribute/"]'), 'home links to Agent discovery and sharing');
      const staticSurfaces = [...doc.querySelectorAll('.glass-surface')];
      assert(staticSurfaces.length === expected.count + 3 && staticSurfaces.every(el => el.hasAttribute('data-glass-surface') && !el.querySelector(':scope > canvas') && win.getComputedStyle(el, '::before').borderTopWidth === '1px'), 'all cards, hero and shared chrome have a polished glass rim without backing canvases');
      const useDesktopFrost = win.matchMedia('(min-width: 48rem) and (not (pointer: coarse)) and (prefers-reduced-motion: no-preference) and (prefers-reduced-transparency: no-preference)').matches && win.CSS.supports('backdrop-filter', 'blur(8px)');
      const filtered = staticSurfaces.filter(el => win.getComputedStyle(el).backdropFilter !== 'none');
      assert(useDesktopFrost ? filtered.length === 1 && filtered[0] === query('.hero') : filtered.length === 0, 'only the desktop hero can use backdrop blur');
      const scene = win.getComputedStyle(doc.body, '::before');
      const sceneImage = scene.backgroundImage.startsWith('url(') && ['glass-scene', 'data:image/svg+xml'].some(src => scene.backgroundImage.includes(src));
      assert(scene.display === 'none' || (sceneImage && scene.animationName === 'none'), 'the glass reveals a single static monochrome backdrop unless disabled by user preferences');
      assert(!query('header astro-island, footer astro-island') && doc.querySelectorAll('canvas').length <= 4, 'glass canvas count stays bounded independently of catalog size');
      assert(Boolean(query('.category-tabs[role=radiogroup]')), 'GlassTabs exposes a radio group');
      const flatBackground = (node) => win.getComputedStyle(node).backgroundImage === 'none';
      assert([doc.documentElement, doc.body, query('.site-mark'), query('.skill-icon')].every(flatBackground), 'site backdrop and badges use flat colors');
      assert(doc.querySelectorAll('.hero-mark').length === 1, 'hero has a single decorative mark');
      const webgl2 = Boolean(doc.createElement('canvas').getContext('webgl2'));
      if (webgl2) {
        await waitFor(() => query('.search-glass[data-glass-ready]'));
        assert(true, 'interactive search still renders through WebGL');
      }
      const input = query('.search-glass input');
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(input, '第一次接触');
      input.dispatchEvent(new win.Event('input', {bubbles: true}));
      await waitFor(() => query('.search-glass input').value === '第一次接触' && cards().length === 1);
      assert(cards()[0] === '查找并使用 BUCT Skill', 'README content is searchable');
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(input, '投稿');
      input.dispatchEvent(new win.Event('input', {bubbles: true}));
      await waitFor(() => query('.search-glass input').value === '投稿' && cards().includes('投稿并分享 BUCT Skill'));
      assert(cards().includes('投稿并分享 BUCT Skill'), 'contributor skill is searchable among other matching terms');
      query('.suggestions button').click();
      await waitFor(() => query('.search-glass input').value === '找技能' && cards().length === 1);
      assert(cards()[0] === '查找并使用 BUCT Skill', 'Chinese alias search');
      query('.category-tabs [role=radio]:nth-of-type(3)').click();
      await waitFor(() => Boolean(query('.empty-card')));
      assert(cards().length === 0, 'search combined with category');
      query('.empty-card button').click();
      await waitFor(() => cards().length === expected.count);
      const themeToggle = query('#theme-toggle');
      assert(Boolean(themeToggle) && Boolean(themeToggle.getAttribute('aria-label')), 'theme toggle is available');
      if (doc.documentElement.dataset.theme === 'dark') {
        themeToggle.click();
        await waitFor(() => doc.documentElement.dataset.theme === 'light');
      }
      const lightBackground = win.getComputedStyle(doc.documentElement).backgroundColor;
      themeToggle.click();
      await waitFor(() => doc.documentElement.dataset.theme === 'dark');
      assert(win.getComputedStyle(doc.documentElement).colorScheme === 'dark' && win.getComputedStyle(doc.documentElement).backgroundColor !== lightBackground, 'dark theme applies');
      assert(themeToggle.getAttribute('aria-label') === '切换到浅色模式' && themeToggle.getAttribute('aria-pressed') === 'true' && win.localStorage.getItem('buct-theme') === 'dark', 'theme choice is announced and stored');
      if (webgl2) {
        await waitFor(() => query('.search-glass[data-glass-ready]'));
        assert(true, 'dark theme keeps WebGL glass ready');
      }
      frame.style.width = '320px';
      await waitFor(() => columns() === 1);
      assert(doc.documentElement.scrollWidth <= win.innerWidth, '320px viewport without horizontal overflow');
      assert(win.getComputedStyle(query('.hero')).backdropFilter === 'none' && win.getComputedStyle(query('.skill-card'), '::before').borderTopWidth === '1px', 'mobile retains the polished glass without large backdrop filters');
      const glassReady = doc.querySelectorAll('[data-glass-ready]').length;
      window.diagnostics = {webgl2, glassReady, homeCanvases: doc.querySelectorAll('canvas').length};
      query('.suggestions button').click();
      await waitFor(() => query('.search-glass input').value === '找技能' && cards().length === 1, 'suggested search');
      query('.category-tabs [role=radio]:nth-of-type(4)').click();
      await waitFor(() => cards().length === 1 && query('.category-tabs [role=radio]:nth-of-type(4)').getAttribute('aria-checked') === 'true', 'intro category');
      frame.style.height = '600px';
      query('.skill-card').scrollIntoView({block: 'center'});
      const cardY = query('.skill-card').getBoundingClientRect().top;
      assert(win.scrollY > 0, 'open a Skill from a scrolled mobile catalog');
      await navigate(() => clickPath('/skills/find-buct-skill/'), '/skills/find-buct-skill/');
      assert(transitionLog.some(entry => entry.phase === 'before-preparation' && entry.card && entry.cardName === 'skill-open' && entry.path === '/'), 'tapping a Skill card marks the tapped card for the shared-element transition');
      assert(transitionLog.some(entry => entry.phase === 'after-swap' && entry.detail && entry.detailName === 'skill-open' && entry.path === '/skills/find-buct-skill/'), 'the detail heading joins the shared-element transition');
      assert(Boolean(query('main[data-detail-enter]')), 'detail content plays the entrance animation after opening a Skill');
      await navigate(() => query('.back-link').click(), '/');
      assert(transitionLog.some(entry => entry.phase === 'before-preparation' && entry.detail && entry.detailName === 'skill-open'), 'the back link marks the detail heading for the reverse transition');
      assert(transitionLog.some(entry => entry.phase === 'after-swap' && entry.card && entry.cardName === 'skill-open' && entry.path === '/'), 'the reverse transition marks the originating Skill card');
      assert(!query('main[data-detail-enter]'), 'the catalog does not replay the detail entrance animation on return');
      await waitFor(() => query('.search-glass input')?.value === '找技能' && cards().length === 1 && query('.category-tabs [role=radio]:nth-of-type(4)').getAttribute('aria-checked') === 'true', 'restored catalog filter');
      assert(true, 'catalog to detail and back link retain the shell, search and category');
      assert(Math.abs(query('.skill-card').getBoundingClientRect().top - cardY) <= 2, 'back link restores the card to its original viewport position');
      await navigate(() => win.history.back(), '/skills/find-buct-skill/');
      transitionLog.length = 0;
      await navigate(() => win.history.back(), '/');
      assert(transitionLog.some(entry => entry.phase === 'before-preparation' && entry.detail && entry.detailName === 'skill-open'), 'browser Back marks the detail heading for the reverse transition');
      assert(transitionLog.some(entry => entry.phase === 'after-swap' && entry.card && entry.cardName === 'skill-open' && entry.path === '/'), 'browser Back returns to the originating Skill card');
      await waitFor(() => cards().length === 1, 'restored catalog after browser Back');
      assert(Math.abs(query('.skill-card').getBoundingClientRect().top - cardY) <= 2, 'browser Back restores the card to its original viewport position');
      await navigate(() => win.history.forward(), '/skills/find-buct-skill/');
      assert(doc.querySelector('.site-nav [aria-current]')?.getAttribute('href') === '/', 'browser Forward retains the shell and correct active navigation');
      frame.style.height = '800px';
      stage = 1;
      await testStage();
    } else if (stage === 1) {
      assert(doc.querySelector('h1').textContent === '查找并使用 BUCT Skill' && !query('#reference-checklist.md') && Boolean(query('.detail-main .prose')), 'real detail route and embedded skill text');
      assert(Boolean(query('.readme-panel')) && query('.readme-panel').textContent.includes('第一次接触 BUCT Skill Hub'), 'README is shown as the human introduction');
      assert(doc.documentElement.dataset.theme === 'dark', 'dark theme persists across pages');
      query('#theme-toggle').click();
      await waitFor(() => doc.documentElement.dataset.theme === 'light' && win.localStorage.getItem('buct-theme') === 'light');
      assert(true, 'theme switches back to light on detail pages');
      await waitFor(() => Boolean(query('.command-text')));
      const command = query('.command-text').textContent;
      const installOrigin = expected.mode === 'preview' ? win.location.origin : expected.origin;
      assert(command === "npx skills@" + expected.cliVersion + " add '" + installOrigin + "' --skill find-buct-skill --agent universal --project --no-telemetry", 'copyable command uses the correct origin for ' + expected.mode);
      assert(doc.querySelectorAll('.install-method[data-glass-surface]').length === 3 && query('.install-target[data-glass-surface]') && query('.reading-panel[data-glass-surface]') && !query('.reading-panel canvas'), 'detail, target selector and all three install methods use lightweight glass');
      if (window.diagnostics.webgl2) {
        const button = query('.install-method .brand-button');
        button.scrollIntoView({block: 'center'});
        await waitFor(() => button.hasAttribute('data-glass-ready'));
        assert(true, 'interactive copy button still renders through WebGL');
      }
      assert(doc.documentElement.scrollWidth <= win.innerWidth, 'mobile detail, including the command, has no horizontal overflow');
      const targetSelect = query('#install-target');
      assert(Boolean(targetSelect) && [...targetSelect.options].some(option => option.value === 'claude-code'), 'agent target selector is available');
      assert(query('#install-target-evidence').textContent.includes('CLI 写入已实测') && query('#install-target-evidence').textContent.includes('不代表已验收客户端加载'), 'CLI evidence does not promise client loading');
      Object.getOwnPropertyDescriptor(win.HTMLSelectElement.prototype, 'value').set.call(targetSelect, 'trae-cn');
      targetSelect.dispatchEvent(new win.Event('change', {bubbles: true}));
      await waitFor(() => query('#install-target-evidence').textContent.includes('尚未实测'));
      Object.getOwnPropertyDescriptor(win.HTMLSelectElement.prototype, 'value').set.call(targetSelect, 'claude-code');
      targetSelect.dispatchEvent(new win.Event('change', {bubbles: true}));
      await waitFor(() => query('.command-text').textContent.includes('--agent claude-code'));
      assert(query('.command-text').textContent.includes('--agent claude-code'), 'agent-specific install command is generated');
      assert(query('.install-destination').textContent === '.claude/skills/find-buct-skill/', 'manual ZIP destination follows the selected agent');
      Object.getOwnPropertyDescriptor(win.HTMLSelectElement.prototype, 'value').set.call(targetSelect, 'universal');
      targetSelect.dispatchEvent(new win.Event('change', {bubbles: true}));
      await waitFor(() => query('.command-text').textContent === command);
      const copied = [];
      Object.defineProperty(win.navigator, 'clipboard', {configurable: true, value: {writeText: async text => { copied.push(text); }}});
      query('.install-method .brand-button').click();
      await waitFor(() => query('.install-method [role=status]').textContent.includes('安装命令已复制'));
      query('.install-method .prompt-button').click();
      await waitFor(() => copied.length === 2);
      assert(copied[0] === command && copied[1] === query('.prompt-preview pre').textContent, 'both copy buttons send the exact displayed text');
      assert(copied[1].includes(command) && copied[1].includes('等我确认') && copied[1].includes('.agents/skills/find-buct-skill/'), 'prompt includes command, project scope and consent');
      const promptButton = query('.install-method .prompt-button');
      await waitFor(() => promptButton.parentElement.querySelector('[role=status]').textContent.includes('安装提示词已复制') && !promptButton.disabled && promptButton.getAttribute('aria-disabled') !== 'true');
      Object.defineProperty(win.navigator, 'clipboard', {configurable: true, value: {writeText: async () => { throw Error('denied'); }}});
      promptButton.click();
      await waitFor(() => promptButton.parentElement.querySelector('[role=status]').textContent.includes('无法访问剪贴板'));
      assert(query('.prompt-preview').open && win.getSelection().toString().trim() === copied[1].trim(), 'clipboard failure opens and selects the prompt for hand-copying');
      const zipLink = query('.install-zip a[download][href$=".zip"]');
      assert(Boolean(zipLink), 'ZIP remains directly accessible');
      const response = await win.fetch(zipLink.href);
      const bytes = await response.arrayBuffer();
      const sha = [...new Uint8Array(await win.crypto.subtle.digest('SHA-256', bytes))].map(byte => byte.toString(16).padStart(2, '0')).join('');
      assert(response.ok && new DataView(bytes).getUint32(0, true) === 0x04034b50 && query('.install-zip-digest code').textContent === 'sha256:' + sha, 'download is a ZIP and matches the displayed digest');
      if (expected.mode === 'release') assert(copied[1].includes(expected.origin + zipLink.pathname), 'Agent install prompt carries the exact same release ZIP');
      else assert(!copied[1].includes(zipLink.pathname), 'preview prompt does not publish a loopback ZIP link');
      stage = 2;
      win.location.reload();
    } else if (stage === 2) {
      initialHeader = query('header');
      assert(Boolean(query('.detail-heading h1')), 'the detail URL also works with a full reload');
      const trigger = query('.plain-text-trigger');
      await waitFor(() => Boolean(query('.command-text')) && Boolean(trigger));
      trigger.focus();
      trigger.click();
      await waitFor(() => Boolean(query('[role=dialog], dialog[open]')));
      assert(Boolean(query('.install-dialog .modal-methods pre')), 'GlassDialog opens and exposes the single-file source');
      [...doc.querySelectorAll('.install-dialog button')].find(button => button.textContent.trim() === '关闭').click();
      await waitFor(() => !query('[role=dialog], dialog[open]'));
      await waitFor(() => doc.activeElement === trigger);
      assert(doc.activeElement === trigger, 'dialog restores keyboard focus');
      stage = 3;
      await navigate(() => clickPath('/skills/buct-skill-pr/'), '/skills/buct-skill-pr/');
      await testStage();
    } else if (stage === 3) {
      const permissions = query('.permission-summary'), install = query('.install-section');
      assert(permissions?.textContent.includes('公开 fork') && (permissions.compareDocumentPosition(install) & win.Node.DOCUMENT_POSITION_FOLLOWING), 'GitHub writes are disclosed before installation');
      assert(Boolean(query('.detail-install-context a[href="#skill-introduction"]') && query('#skill-introduction')), 'README is linked before installation');
      if (expected.mode === 'release') assert(query('.detail-labels').textContent.includes(expected.helper.review.approval ? '非独立审核' : '独立 PR 审核'), 'the actual kind of review is labeled before installation');
      stage = 4;
      await navigate(() => clickPath('/guide/#agent-discovery'), '/guide/');
      assert(win.location.hash === '#agent-discovery' && query('.site-nav [aria-current]')?.getAttribute('href') === '/guide/', 'cross-page links preserve the anchor and update the persistent navigation');
      await testStage();
    } else {
      assert(Boolean(query('.info-page[data-glass-surface] h1')) && !query('.info-page > canvas'), 'guide, contribution and privacy use lightweight glass reading panels: ' + win.location.pathname);
      if (stage === 4) {
        const discovery = query('#agent-discovery');
        assert(Boolean(discovery?.querySelector('a[href="/skills/find-buct-skill/#install"]')), 'guide links to the installable finder');
        if (expected.origin) {
          discovery.scrollIntoView({block: 'center'});
          await waitFor(() => discovery.querySelector('astro-island:not([ssr])'));
          let copiedPrompt;
          Object.defineProperty(win.navigator, 'clipboard', {configurable: true, value: {writeText: async text => { copiedPrompt = text; }}});
          discovery.querySelector('button').click();
          await waitFor(() => copiedPrompt);
          assert(copiedPrompt === discovery.querySelector('pre').textContent && copiedPrompt.includes(expected.origin + '/.well-known/agent-skills/search-index.json') && copiedPrompt.includes('不要直接安装'), 'guide copies an Agent discovery prompt using the public search index');
        }
      } else if (stage === 5) {
        assert(query('a[href="/skills/buct-skill-pr/#install"]') && query('#contribute-manual') && query('a[href$="/buct-skill-hub"]'), 'submission page provides Agent and manual paths');
        const submission = query('section[aria-labelledby="contribute-agent"]');
        const [major, minor] = expected.helper.version.split('.').map(Number);
        if (major > 1 || (major === 1 && minor >= 1)) {
          assert(submission.textContent.includes('保留目录结构和执行位') && !submission.textContent.includes('当前投稿助手不支持'), 'new helper advertises script support');
          if (expected.helper.discovery.type === 'skill-md') assert([...submission.querySelectorAll('a')].some((link) => link.getAttribute('href') === expected.helper.discovery.url), 'fixed source matches this helper build');
        } else {
          assert(submission.textContent.includes('请走下方手动流程'), 'old helper still points script submissions to the manual flow');
        }
      }
      if (++stage < 7) {
        const path = stage === 5 ? '/contribute/' : '/about/';
        await navigate(() => clickPath(path), path);
        await testStage();
      } else {
        const realMatchMedia = win.matchMedia.bind(win);
        win.matchMedia = (query) => query.includes('prefers-reduced-motion: reduce')
          ? { matches: true, media: query, onchange: null, addListener() {}, removeListener() {}, addEventListener() {}, removeEventListener() {}, dispatchEvent: () => false }
          : realMatchMedia(query);
        let sawReducedTransition = false;
        const recordReduced = () => { if (query('.skill-card[data-skill-transition]')) sawReducedTransition = true; };
        doc.addEventListener('astro:before-preparation', recordReduced);
        await navigate(() => clickPath('/'), '/');
        await waitFor(() => Boolean(query('.skill-card[data-skill-name="find-buct-skill"] .card-link')), 'catalog for reduced-motion check');
        const reducedMain = query('main');
        query('.skill-card[data-skill-name="find-buct-skill"] .card-link').click();
        await waitFor(() => win.location.pathname === '/skills/find-buct-skill/' && query('main') !== reducedMain, 'reduced-motion detail route');
        assert(!sawReducedTransition, 'prefers-reduced-motion disables the shared-element transition');
        doc.removeEventListener('astro:before-preparation', recordReduced);
        win.matchMedia = realMatchMedia;
        if (expected.hasLicense) {
          await navigate(() => clickPath('/skills/buct-auth/'), '/skills/buct-auth/');
          const license = query('[id="reference-license.txt"]');
          assert(Boolean(license), 'license reference has a stable anchor');
          const file = license.closest('details');
          const summary = file.querySelector('summary');
          assert(!file.open && summary.textContent.includes('许可证全文') && summary.textContent.includes('GPL-3.0-only') && !query('.reference-panel canvas'), 'the license is a collapsed, clearly labeled lightweight row by default');
          summary.click();
          assert(file.open && license.querySelector('pre').textContent.includes('GNU GENERAL PUBLIC LICENSE') && license.querySelector('pre').textContent.includes('END OF TERMS AND CONDITIONS'), 'expanding the row exposes the full license');
          assert(doc.documentElement.scrollWidth <= win.innerWidth && license.querySelector('pre').scrollWidth <= license.querySelector('pre').clientWidth, 'expanded license text wraps at 320px');
          summary.click();
          assert(!file.open, 'the license can be collapsed again');
          query('.facts a[href="#reference-license.txt"]').click();
          await waitFor(() => file.open && win.location.hash === '#reference-license.txt', 'license link in source and review');
          assert(true, 'the license link in source and review opens the matching reference');
        }
        await checkStaticNavigation();
        report({checks, ...window.diagnostics});
      }
    }
  } catch (error) { report({checks, error: String(error)}); }
};
frame.onload = () => (stage === 0 && !initialHeader || stage === 2) ? testStage() : report({checks, error: 'unexpected document reload'});
frame.src = '/';
</script>'''


def main():
    root = Path(__file__).resolve().parents[1]
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--dist', type=Path, default=root / 'dist')
    dist = parser.parse_args().dist.resolve()
    manifest = json.loads((dist / 'release-manifest.json').read_text(encoding='utf-8'))
    project = json.loads((root / 'release/project.json').read_text(encoding='utf-8'))
    assert manifest['mode'] in ('preview', 'release'), 'Unexpected build mode'
    assert manifest['mode'] != 'release' or project['origin'], 'Release needs a configured origin'
    page = PAGE.replace('__BUCT_EXPECTED__', json.dumps({
        'mode': manifest['mode'], 'origin': project['origin'], 'cliVersion': project['cliVersion'], 'count': len(manifest['skills']),
        'hasLicense': any(row['name'] == 'buct-auth' for row in manifest['skills']),
        'helper': next(row for row in manifest['skills'] if row['name'] == 'buct-skill-pr'),
    }).replace('<', '\\u003c'))
    result, done = {}, Event()

    class Handler(SimpleHTTPRequestHandler):
        def __init__(self, *args, **kwargs):
            super().__init__(*args, directory=dist, **kwargs)

        def do_GET(self):
            if self.path != '/__test':
                return super().do_GET()
            self.send_response(200)
            self.send_header('Content-Type', 'text/html; charset=utf-8')
            self.end_headers()
            self.wfile.write(page.encode())

        def do_POST(self):
            if self.path != '/__report' or int(self.headers.get('Content-Length', 0)) > 16384:
                return self.send_error(404)
            result.update(json.loads(self.rfile.read(int(self.headers['Content-Length']))))
            self.send_response(204)
            self.end_headers()
            done.set()

        def log_message(self, *_):
            pass

    # Snap Firefox isolates /tmp and hides dot directories; use an ignored project path.
    with ThreadingHTTPServer(('127.0.0.1', 0), Handler) as server, TemporaryDirectory(dir=root, prefix='buct-ui-test-') as profile:
        Thread(target=server.serve_forever, daemon=True).start()
        url = f'http://127.0.0.1:{server.server_port}/__test'
        chrome = os.environ.get('BUCT_CHROME')
        if chrome:
            args = [chrome, '--headless', '--disable-background-networking', '--disable-component-update',
                    '--disable-crash-reporter', '--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                    '--window-size=1280,960', f'--user-data-dir={profile}', url]
        else:
            args = ['firefox', '--headless', '--no-remote', '--profile', profile, url]
        browser = subprocess.Popen(args, stdout=subprocess.DEVNULL)
        try:
            assert done.wait(40 if chrome else 25), f'Browser did not report results (status: {browser.poll()})'
            print(json.dumps(result, ensure_ascii=False))
            assert 'error' not in result, result.get('error')
            assert not chrome or result.get('webgl2'), 'Chrome did not enable WebGL2'
        finally:
            browser.terminate()
            try:
                browser.wait(timeout=5)
            except subprocess.TimeoutExpired:
                browser.kill()
                browser.wait()
            server.shutdown()


if __name__ == '__main__':
    main()
