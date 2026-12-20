import { useState, type RefObject } from 'react';
import { GlassButton } from '../vendor/liquid-glass/glass-button';
import { Icon } from './Icon';

export function CopyButton({ label, value, text, primary = false }: { label: string; value: string; text: RefObject<HTMLPreElement | null>; primary?: boolean }) {
  const [status, setStatus] = useState('');
  const copy = async () => {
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
    <GlassButton material={primary ? 'tinted' : 'clear'} className={primary ? 'brand-button' : 'prompt-button'} pull={false} icon={<Icon name="copy" />} onClick={copy}>复制{label}</GlassButton>
    <p className="copy-feedback" role="status">{status}</p>
  </div>;
}
