import { useEffect, useRef, useState, type RefObject } from 'react';
import { GlassButton } from '../vendor/liquid-glass/glass-button';
import { GlassDialog, GlassDialogClose, GlassDialogContent, GlassDialogDescription, GlassDialogFooter, GlassDialogTitle, GlassDialogTrigger } from '../vendor/liquid-glass/glass-dialog';
import { getInstallMethods, installTargets, type InstallSpec } from '../lib/install';
import { GlassSurface } from './GlassSurface';
import { Icon } from './Icon';

function CopyButton({ label, value, text, primary = false }: { label: string; value: string | null; text: RefObject<HTMLPreElement | null>; primary?: boolean }) {
  const [status, setStatus] = useState('');
  const copy = async () => {
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      setStatus(`${label}已复制。`);
    } catch {
      const node = text.current;
      if (node) {
        const details = node.closest('details');
        if (details) details.open = true;
        node.focus();
        const selection = window.getSelection();
        const range = document.createRange();
        range.selectNodeContents(node);
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setStatus(`无法访问剪贴板，请手动复制${label}。`);
    }
  };
  return <div className="method-action">
    <GlassButton material={primary ? 'tinted' : 'clear'} className={primary ? 'brand-button' : 'prompt-button'} pull={false} disabled={!value} icon={<Icon name="copy" />} onClick={copy}>复制{label}</GlassButton>
    <p className="copy-feedback" role="status">{status}</p>
  </div>;
}

export function InstallPanel({ install, markdown, zipUrl }: { install: InstallSpec; markdown?: string; zipUrl: string }) {
  const [browserOrigin, setBrowserOrigin] = useState<string>();
  const [targetId, setTargetId] = useState(installTargets[0].id);
  const commandText = useRef<HTMLPreElement>(null);
  const promptText = useRef<HTMLPreElement>(null);
  const markdownText = useRef<HTMLPreElement>(null);
  useEffect(() => {
    if (install.preview && zipUrl.startsWith('/artifacts/')) setBrowserOrigin(window.location.origin);
  }, [install.preview, zipUrl]);
  const target = installTargets.find((item) => item.id === targetId) ?? installTargets[0];
  const { command, prompt } = getInstallMethods(install, browserOrigin, target.id);

  return <section className="install-section" aria-labelledby="install-title">
    <div className="install-heading">
      <div><p className="eyebrow">INSTALL SKILL</p><h2 id="install-title">安装这个 Skill</h2></div>
      <span className="pill"><Icon name="shield" /> 仅当前项目 · 需确认</span>
    </div>
    {install.preview && <p className="install-notice">开发预览，尚未正式审核。CLI 仅用于本机预览；在其他环境可下载 ZIP 后交给 Agent。</p>}
    <GlassSurface tone="card" className="install-target">
      <label htmlFor="install-target">安装目标 Agent</label>
      <select id="install-target" aria-describedby="install-target-evidence" value={target.id} onChange={(event) => setTargetId(event.target.value)}>
        {installTargets.map((item) => <option key={item.id} value={item.id}>{item.label}（{item.path}/）</option>)}
      </select>
      <p id="install-target-evidence">{target.note} {target.writeVerified ? 'CLI 写入已实测；不代表已验收客户端加载。' : '目录来自固定版本 CLI 的配置，尚未实测安装或客户端加载。'}</p>
    </GlassSurface>
    <div className="install-methods">
      <GlassSurface tone="card" className="install-method">
        <div className="method-heading"><span className="skill-icon"><Icon name="terminal" /></span><div><span className="eyebrow">01 · TERMINAL</span><h3>用命令安装</h3></div></div>
        <p>在目标项目的终端中运行。需要 Node.js 和 npm；当前目标为 {target.label}，会写入 <code>{target.path}/{install.name}/</code>。</p>
        {command ? <pre className="install-code command-text" ref={commandText} tabIndex={0}><code>{command}</code></pre> : <p className="install-code unavailable">{install.preview ? '当前没有可用的本机预览地址。可以下载 ZIP，或用安装提示词走 ZIP 安装。' : '正式分发地址尚未配置。请使用 ZIP 安装。'}</p>}
        {command && <p className="install-hint">如果 CLI 另问是否安装 <code>find-skills</code>，请选择 No。</p>}
        <CopyButton key={`command:${targetId}`} label="安装命令" value={command} text={commandText} primary />
      </GlassSurface>
      <GlassSurface tone="card" className="install-method">
        <div className="method-heading"><span className="skill-icon intro"><Icon name="spark" /></span><div><span className="eyebrow">02 · AGENT</span><h3>请 Agent 安装</h3></div></div>
        <p>把提示词发给能操作项目文件的 Agent。它会先说明来源和路径，再等你确认。</p>
        <details className="reference prompt-preview"><summary>查看提示词全文</summary><pre className="install-code" ref={promptText} tabIndex={0}>{prompt}</pre></details>
        <CopyButton key={`prompt:${targetId}`} label="安装提示词" value={prompt} text={promptText} />
      </GlassSurface>
    </div>
    <div className="install-alternatives">
      <GlassButton asChild pull={false} icon={<Icon name="download" />} iconPosition="start"><a href={zipUrl} download>{install.preview ? '下载预览 ZIP' : '下载 ZIP'}</a></GlassButton>
      {markdown && <GlassDialog>
        <GlassDialogTrigger size="md" className="plain-text-trigger">查看纯文本</GlassDialogTrigger>
        <GlassDialogContent className="install-dialog" tint={0.78}>
          <GlassDialogTitle>Skill 纯文本</GlassDialogTitle>
          <GlassDialogDescription>仅供阅读与复制，不会安装 Skill。</GlassDialogDescription>
          <div className="modal-methods"><pre className="install-code" ref={markdownText} tabIndex={0}>{markdown}</pre></div>
          <GlassDialogFooter><CopyButton label=" SKILL.md" value={markdown} text={markdownText} /><GlassDialogClose>关闭</GlassDialogClose></GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>}
    </div>
  </section>;
}
