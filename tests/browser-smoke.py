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
const waitFor = async (condition) => {
  for (let i = 0; i < 80; i++) {
    if (condition()) return;
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  throw Error('timed out waiting for browser state at ' + frame.contentWindow.location.pathname);
};
let stage = 0;
frame.onload = async () => {
  const win = frame.contentWindow, doc = frame.contentDocument;
  const query = (selector) => doc.querySelector(selector);
  const columns = () => win.getComputedStyle(query('.skill-grid')).gridTemplateColumns.split(' ').length;
  const cards = () => [...doc.querySelectorAll('.skill-card .card-link')].map(a => a.textContent);
  try {
    await waitFor(() => query('astro-island') && !query('astro-island').hasAttribute('ssr'));
    if (stage === 0) {
      assert(cards().length === expected.count && cards().includes('投稿并分享 BUCT Skill') && cards().includes('查找并使用 BUCT Skill') && columns() === 2 && Boolean(query('.search-glass[data-glass-host]')), 'desktop layout and genuine glass search');
      assert(query('.hero-actions a[href="/guide/#agent-discovery"]') && query('.hero-actions a[href="/contribute/"]'), 'home links to Agent discovery and sharing');
      assert(Boolean(query('.site-header[data-glass-host]') && query('.hero[data-glass-host]') && query('.site-footer[data-glass-host]')), 'home and shared navigation/footer use real glass surfaces');
      assert(Boolean(query('.category-tabs[role=radiogroup]')), 'GlassTabs exposes a radio group');
      const flatBackground = (node) => win.getComputedStyle(node).backgroundImage === 'none';
      assert([doc.documentElement, doc.body, query('.site-mark'), query('.skill-icon')].every(flatBackground), 'site backdrop and badges use flat colors');
      assert(doc.querySelectorAll('.hero-mark').length === 1, 'hero has a single decorative mark');
      const webgl2 = Boolean(doc.createElement('canvas').getContext('webgl2'));
      if (webgl2) {
        await waitFor(() => ['.site-header', '.hero', '.search-glass', '.skill-card'].every(name => query(name + '[data-glass-ready]')));
        assert(true, 'site chrome, hero, search and directory cards render through WebGL');
      }
      const input = query('.search-glass input');
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(input, '第一次接触');
      input.dispatchEvent(new win.Event('input', {bubbles: true}));
      await waitFor(() => query('.search-glass input').value === '第一次接触' && cards().length === 1);
      assert(cards()[0] === '查找并使用 BUCT Skill', 'README content is searchable');
      Object.getOwnPropertyDescriptor(win.HTMLInputElement.prototype, 'value').set.call(input, '投稿');
      input.dispatchEvent(new win.Event('input', {bubbles: true}));
      await waitFor(() => query('.search-glass input').value === '投稿' && cards().length === 1);
      assert(cards()[0] === '投稿并分享 BUCT Skill', 'contributor skill is searchable');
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
        await waitFor(() => ['.site-header', '.hero', '.search-glass', '.skill-card'].every(name => query(name + '[data-glass-ready]')));
        assert(true, 'dark theme keeps WebGL glass ready');
      }
      frame.style.width = '320px';
      await waitFor(() => columns() === 1);
      assert(doc.documentElement.scrollWidth <= win.innerWidth, '320px viewport without horizontal overflow');
      const glassReady = doc.querySelectorAll('[data-glass-ready]').length;
      stage = 1;
      window.diagnostics = {webgl2, glassReady};
      query('a[href="/skills/find-buct-skill/"]').click();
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
      assert(doc.querySelectorAll('.install-method[data-glass-host]').length === 3 && query('.install-target[data-glass-host]') && query('.reading-panel[data-glass-host]'), 'detail, target selector and all three install methods use glass');
      if (window.diagnostics.webgl2) {
        for (const selector of ['.detail-heading', '.install-target', '.install-method', '.install-zip']) {
          const surface = query(selector);
          surface.scrollIntoView({block: 'center'});
          await waitFor(() => surface.hasAttribute('data-glass-ready'));
          assert(true, 'detail surface renders through WebGL: ' + selector);
        }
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
      win.location.href = '/skills/find-buct-skill/';
    } else if (stage === 2) {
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
      win.location.href = '/skills/buct-skill-pr/';
    } else if (stage === 3) {
      const permissions = query('.permission-summary'), install = query('.install-section');
      assert(permissions?.textContent.includes('公开 fork') && (permissions.compareDocumentPosition(install) & win.Node.DOCUMENT_POSITION_FOLLOWING), 'GitHub writes are disclosed before installation');
      assert(Boolean(query('.detail-install-context a[href="#skill-introduction"]') && query('#skill-introduction')), 'README is linked before installation');
      if (expected.mode === 'release') assert(query('.detail-labels').textContent.includes(expected.helper.review.approval ? '非独立审核' : '独立 PR 审核'), 'the actual kind of review is labeled before installation');
      stage = 4;
      win.location.href = '/guide/';
    } else {
      assert(Boolean(query('.info-page[data-glass-host] h1')), 'guide, contribution and privacy use glass reading panels: ' + win.location.pathname);
      if (window.diagnostics.webgl2) {
        await waitFor(() => query('.info-page[data-glass-ready]'));
        assert(true, 'reading panel renders through WebGL: ' + win.location.pathname);
      }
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
      if (++stage < 7) win.location.href = stage === 5 ? '/contribute/' : '/about/';
      else report({checks, ...window.diagnostics});
    }
  } catch (error) { report({checks, error: String(error)}); }
};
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
