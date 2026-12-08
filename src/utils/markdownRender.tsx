import React from 'react';

function sanitizeHref(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (
    trimmed.startsWith('/') ||
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('mailto:')
  ) {
    return trimmed;
  }
  return null;
}

function renderInline(text: string, keyPrefix: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/g);
  return tokens.map((tok, idx) => {
    const key = `${keyPrefix}-${idx}`;
    if (!tok) return null;

    if (tok.startsWith('**') && tok.endsWith('**') && tok.length > 4) {
      return (
        <strong key={key} className="font-semibold text-[#1C1917]">
          {tok.slice(2, -2)}
        </strong>
      );
    }

    if (tok.startsWith('`') && tok.endsWith('`') && tok.length > 2) {
      return (
        <code
          key={key}
          className="px-1.5 py-0.5 rounded bg-[#F3EEE5] text-[#1C1917] font-mono text-[0.9em]"
        >
          {tok.slice(1, -1)}
        </code>
      );
    }

    const linkMatch = tok.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (linkMatch) {
      const href = sanitizeHref(linkMatch[2]);
      if (href) {
        const isExternal = href.startsWith('http://') || href.startsWith('https://');
        return (
          <a
            key={key}
            href={href}
            target={isExternal ? '_blank' : undefined}
            rel={isExternal ? 'noopener noreferrer' : undefined}
            className="text-[#063582] underline underline-offset-4 hover:text-[#04255C] font-medium"
          >
            {linkMatch[1]}
          </a>
        );
      }
      return <span key={key}>{linkMatch[1]}</span>;
    }

    return <React.Fragment key={key}>{tok}</React.Fragment>;
  });
}

export const MarkdownDocument: React.FC<{ content: string }> = ({ content }) => {
  const lines = content.replace(/\r\n/g, '\n').split('\n');
  const nodes: React.ReactNode[] = [];
  let i = 0;

  while (i < lines.length) {
    const trimmed = lines[i].trim();

    if (!trimmed) {
      i++;
      continue;
    }

    if (trimmed === '---' || trimmed === '***') {
      nodes.push(<hr key={`hr-${i}`} className="border-[#E6DFD3] my-5" />);
      i++;
      continue;
    }

    if (trimmed.startsWith('|') && i + 1 < lines.length && lines[i + 1].trim().startsWith('|')) {
      const tableLines: string[] = [];
      const tableStart = i;
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        tableLines.push(lines[i].trim());
        i++;
      }
      const rows = tableLines
        .filter((tl) => !/^\|[\s:-]+\|/.test(tl))
        .map((tl) =>
          tl
            .replace(/^\|/, '')
            .replace(/\|$/, '')
            .split('|')
            .map((cell) => cell.trim())
        );

      if (rows.length > 0) {
        const [head, ...body] = rows;
        nodes.push(
          <div key={`tbl-${tableStart}`} className="overflow-x-auto my-4 border border-[#E6DFD3] rounded-lg">
            <table className="w-full text-sm text-left">
              <thead className="bg-[#FAF7F2] border-b border-[#E6DFD3]">
                <tr>
                  {head.map((cell, cIdx) => (
                    <th key={cIdx} className="px-3.5 py-2.5 font-semibold text-[#1C1917]">
                      {renderInline(cell, `th-${tableStart}-${cIdx}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F3EEE5]">
                {body.map((row, rIdx) => (
                  <tr key={rIdx} className="bg-white">
                    {row.map((cell, cIdx) => (
                      <td key={cIdx} className="px-3.5 py-2.5 text-[#57534E] align-top">
                        {renderInline(cell, `td-${tableStart}-${rIdx}-${cIdx}`)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      }
      continue;
    }

    if (trimmed.startsWith('# ')) {
      nodes.push(
        <h2
          key={`h1-${i}`}
          className="font-display text-xl sm:text-2xl font-semibold text-[#1C1917] pt-3 pb-1"
        >
          {renderInline(trimmed.slice(2).trim(), `h1-${i}`)}
        </h2>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('## ')) {
      nodes.push(
        <h3
          key={`h2-${i}`}
          className="font-display text-lg font-semibold text-[#063582] pt-4 pb-1 border-b border-[#F3EEE5]"
        >
          {renderInline(trimmed.slice(3).trim(), `h2-${i}`)}
        </h3>
      );
      i++;
      continue;
    }

    if (trimmed.startsWith('### ')) {
      nodes.push(
        <h4 key={`h3-${i}`} className="font-sans text-sm sm:text-base font-semibold text-[#1C1917] pt-3">
          {renderInline(trimmed.slice(4).trim(), `h3-${i}`)}
        </h4>
      );
      i++;
      continue;
    }

    // Group contiguous list lines
    if (
      trimmed.startsWith('- [ ] ') ||
      trimmed.startsWith('- [x] ') ||
      trimmed.startsWith('- ') ||
      trimmed.startsWith('* ')
    ) {
      const listStart = i;
      const items: Array<{ checked?: boolean; text: string }> = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        if (cur.startsWith('- [ ] ')) {
          items.push({ checked: false, text: cur.slice(6).trim() });
          i++;
        } else if (cur.startsWith('- [x] ')) {
          items.push({ checked: true, text: cur.slice(6).trim() });
          i++;
        } else if (cur.startsWith('- ') || cur.startsWith('* ')) {
          items.push({ text: cur.slice(2).trim() });
          i++;
        } else {
          break;
        }
      }
      nodes.push(
        <ul key={`ul-${listStart}`} className="space-y-1.5 pl-1 my-2.5 text-sm sm:text-base text-[#57534E]">
          {items.map((item, idx) => (
            <li key={idx} className="flex items-start gap-2.5 leading-relaxed">
              {item.checked !== undefined ? (
                <span
                  aria-hidden="true"
                  className={`mt-1 w-4 h-4 rounded border shrink-0 inline-flex items-center justify-center text-[10px] ${
                    item.checked
                      ? 'bg-[#063582] border-[#063582] text-white'
                      : 'border-[#A8A29E] bg-white'
                  }`}
                >
                  {item.checked ? '✓' : ''}
                </span>
              ) : (
                <span aria-hidden="true" className="mt-2.5 w-1.5 h-1.5 rounded-full bg-[#063582] shrink-0" />
              )}
              <span>{renderInline(item.text, `li-${listStart}-${idx}`)}</span>
            </li>
          ))}
        </ul>
      );
      continue;
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      const listStart = i;
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = cur.match(/^\d+\.\s+(.*)$/);
        if (!m) break;
        items.push(m[1].trim());
        i++;
      }
      nodes.push(
        <ol
          key={`ol-${listStart}`}
          className="list-decimal list-outside pl-5 space-y-1.5 my-2.5 text-sm sm:text-base text-[#57534E]"
        >
          {items.map((text, idx) => (
            <li key={idx} className="leading-relaxed pl-1">
              {renderInline(text, `oli-${listStart}-${idx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    nodes.push(
      <p key={`p-${i}`} className="text-sm sm:text-base text-[#57534E] leading-relaxed my-2">
        {renderInline(trimmed, `p-${i}`)}
      </p>
    );
    i++;
  }

  return <div className="space-y-1">{nodes}</div>;
};
