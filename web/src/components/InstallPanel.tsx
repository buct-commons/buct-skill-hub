import { useEffect, useRef, useState } from 'react';
import { getInstallMethods, installTargets, type InstallSpec } from '../lib/install';
import { CopyButton } from './CopyButton';
import { Icon } from './Icon';

export function InstallPanel({ install, markdown, zipUrl }: { install: InstallSpec; markdown?: string; zipUrl: string }) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [browserOrigin, setBrowserOrigin] = useState<string>();
  const [targetId, setTargetId] = useState(installTargets[0].id);
  const commandText = useRef<HTMLPreElement>(null);
  const promptText = useRef<HTMLPreElement>(null);
  const markdownText = useRef<HTMLPreElement>(null);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (install.preview && zipUrl.startsWith('/artifacts/')) setBrowserOrigin(window.location.origin);
  }, [install.preview, zipUrl]);
  useEffect(() => {
    panelRef.current?.setAttribute('data-hydrated', '');
  }, []);
  const target = installTargets.find((item) => item.id === targetId) ?? installTargets[0];
  const { command, prompt, destination } = getInstallMethods(install, browserOrigin, target.id, zipUrl);

  return (
    <div className="install-panel" ref={panelRef}>
      {install.preview && <p className="install-notice">开发预览，尚未正式审核。CLI 仅用于本机预览；在其他环境可下载 ZIP 后交给 Agent。</p>}
      <section className="side-card install-method install-agent" id="install-agent" aria-labelledby="agent-install-title">
        <h2 id="agent-install-title">将提示词发送给你的 Agent</h2>
        <p>把提示词发给能操作项目文件的 Agent。提示词包含来源、版本和校验值，并要求 Agent 在写入前等你确认。</p>
        <div className="target-field">
          <label htmlFor="install-target">安装目标 Agent</label>
          <select className="agent-select" id="install-target" aria-describedby="install-target-evidence" value={target.id} onChange={(event) => setTargetId(event.target.value)}>
            {installTargets.map((item) => <option key={item.id} value={item.id}>{item.label}（{item.path}/）</option>)}
          </select>
          <p id="install-target-evidence" className="target-note">{target.note} {target.writeVerified ? 'CLI 写入已实测；不代表已验收客户端加载。' : '目录来自固定版本 CLI 的配置，尚未实测安装或客户端加载。'}</p>
        </div>
        <details className="reference prompt-preview"><summary>查看提示词全文</summary><pre className="install-code" ref={promptText} tabIndex={0}>{prompt}</pre></details>
        <CopyButton key={`prompt:${targetId}`} label="安装提示词" value={prompt} text={promptText} className="copy-prompt" />
      </section>
      <section className="side-card install-method install-command" id="install-command" aria-labelledby="command-install-title">
        <h2 id="command-install-title">使用终端命令</h2>
        <p>在目标项目的终端中运行。需要 Node.js 和 npm；当前目标为 {target.label}，会写入 <code>{destination}</code>。</p>
        {command ? <pre className="install-code command-preview command-text" ref={commandText} tabIndex={0}><code>{command}</code></pre> : <p className="install-code unavailable">{install.preview ? '当前没有可用的本机预览地址。可以下载 ZIP，或用安装提示词走 ZIP 安装。' : '正式分发地址尚未配置。请使用 ZIP 安装。'}</p>}
        {command && <p className="install-hint">如果 CLI 另问是否安装 <code>find-skills</code>，请选择 No。</p>}
        {command && <CopyButton key={`command:${targetId}`} label="安装命令" value={command} text={commandText} primary className="copy-command" />}
      </section>
      <section className="side-card install-method install-zip" id="install-zip" aria-labelledby="zip-install-title">
        <h2 id="zip-install-title">下载 ZIP 手动安装</h2>
        <p>不需要 npm。下载后先核对 SHA-256，将包内文件按原目录结构解压到 <code className="install-destination">{destination}</code>。不要直接覆盖同名 Skill，也不要在安装时运行脚本。</p>
        <details className="reference install-zip-digest"><summary>查看 ZIP 的 SHA-256</summary><code>{install.zipDigest}</code></details>
        <div className="method-action"><a className="button button-secondary" href={zipUrl} download><Icon name="download" />{install.preview ? '下载预览 ZIP' : '下载安装包'}</a></div>
      </section>
      {markdown && (
        <>
          <div className="plain-text-row">
            <button ref={triggerRef} type="button" className="button button-secondary plain-text-trigger" aria-haspopup="dialog" onClick={() => dialogRef.current?.showModal()}>查看 Skill 纯文本</button>
          </div>
          <dialog ref={dialogRef} className="install-dialog" aria-labelledby="install-dialog-title" aria-describedby="install-dialog-description" onClose={() => triggerRef.current?.focus()} onClick={(event) => { if (event.target === event.currentTarget) event.currentTarget.close(); }}>
            <div className="dialog-header">
              <div><h2 id="install-dialog-title">Skill 纯文本</h2><p id="install-dialog-description">仅供阅读与复制，不会安装 Skill。</p></div>
            </div>
            <div className="modal-methods"><pre className="install-code" ref={markdownText} tabIndex={0}>{markdown}</pre></div>
            <div className="dialog-actions">
              <CopyButton label="SKILL.md" value={markdown} text={markdownText} className="copy-markdown" />
              <button type="button" className="button button-secondary" onClick={() => dialogRef.current?.close()}>关闭</button>
            </div>
          </dialog>
        </>
      )}
    </div>
  );
}
