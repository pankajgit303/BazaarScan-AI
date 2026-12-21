/**
 * Renders WhatsApp-style formatting safely: *bold*, _italic_, ~strike~, ```mono```.
 * Text is HTML-escaped first, so no user content can inject markup.
 */
const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

export function toWhatsAppHtml(text: string): string {
  return escapeHtml(text)
    .replace(/```([\s\S]+?)```/g, '<code class="font-mono text-[0.9em]">$1</code>')
    .replace(/(^|[\s(])\*([^*\n]+)\*(?=[\s).,!?:]|$)/gm, '$1<strong>$2</strong>')
    .replace(/(^|[\s(])_([^_\n]+)_(?=[\s).,!?:]|$)/gm, '$1<em>$2</em>')
    .replace(/(^|[\s(])~([^~\n]+)~(?=[\s).,!?:]|$)/gm, '$1<s>$2</s>');
}

export function WhatsAppText({ text, className = '' }: { text: string; className?: string }) {
  return (
    <div
      className={`whitespace-pre-wrap break-words ${className}`}
      // Safe: content is escaped in toWhatsAppHtml before formatting tags are added.
      dangerouslySetInnerHTML={{ __html: toWhatsAppHtml(text) }}
    />
  );
}
