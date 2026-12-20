import { useRef } from 'react';
import { CopyButton } from './CopyButton';

export function AgentDiscovery({ prompt }: { prompt: string }) {
  const text = useRef<HTMLPreElement>(null);
  return <div className="discovery-prompt">
    <details className="reference"><summary>查看查找提示词</summary><pre ref={text} className="install-code" tabIndex={0}>{prompt}</pre></details>
    <CopyButton label="查找提示词" value={prompt} text={text} primary />
  </div>;
}
