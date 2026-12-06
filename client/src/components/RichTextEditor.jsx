import { useRef, useEffect } from 'react';

// Lightweight rich-text editor backed by contentEditable. Stores HTML.
// Supports bold, italic and bullet/numbered lists via document.execCommand.
export default function RichTextEditor({ value, onChange, placeholder }) {
  const ref = useRef(null);

  // Sync external value in only when it differs, to avoid clobbering the caret.
  useEffect(() => {
    if (ref.current && ref.current.innerHTML !== (value || '')) {
      ref.current.innerHTML = value || '';
    }
  }, [value]);

  const exec = (cmd) => {
    document.execCommand(cmd, false, null);
    ref.current?.focus();
    onChange(ref.current.innerHTML);
  };

  const Btn = ({ cmd, children }) => (
    <button
      type="button"
      onMouseDown={(e) => {
        e.preventDefault();
        exec(cmd);
      }}
      className="rounded px-2 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-100"
    >
      {children}
    </button>
  );

  return (
    <div className="rounded-lg border border-slate-300">
      <div className="flex gap-1 border-b border-slate-200 px-1 py-1">
        <Btn cmd="bold">B</Btn>
        <Btn cmd="italic">
          <span className="italic">I</span>
        </Btn>
        <Btn cmd="insertUnorderedList">• List</Btn>
        <Btn cmd="insertOrderedList">1. List</Btn>
      </div>
      <div
        ref={ref}
        contentEditable
        data-placeholder={placeholder}
        onInput={(e) => onChange(e.currentTarget.innerHTML)}
        className="editor rich-text min-h-[90px] px-3 py-2 text-sm outline-none"
        suppressContentEditableWarning
      />
    </div>
  );
}
