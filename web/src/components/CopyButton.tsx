import { useEffect, useRef, useState, type RefObject } from 'react';
import { Icon } from './Icon';

export function CopyButton({ label, value, text, primary = false, className = '' }: { label: string; value: string; text?: RefObject<HTMLPreElement | null>; primary?: boolean; className?: string }) {
  const [status, setStatus] = useState('');
  const buttonRef = useRef<HTMLButtonElement>(null);
  useEffect(() => { buttonRef.current?.setAttribute('data-hydrated', ''); }, []);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setStatus(`${label}已复制。`);
    } catch {
      const node = text?.current;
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
  return (
    <div className="copy-action">
      <button ref={buttonRef} type="button" className={`button ${primary ? 'button-primary' : 'button-secondary'} ${className}`.trim()} onClick={copy}>
        <Icon name="copy" />复制{label}
      </button>
      <p className="copy-feedback" role="status">{status}</p>
    </div>
  );
}
