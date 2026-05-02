import React from 'react';
import { Box, Text } from 'ink';
import type { Entry } from '../fs/list.ts';
import { C, GLYPH } from './styles.ts';

type Props = {
  entries: Entry[];
  highlights: number[][];
  hotFlags: boolean[];
  cursor: number;
  height: number;
  focused: boolean;
  query: string;
};

function renderName(
  label: string,
  hl: number[],
  baseColor: string,
  selected: boolean,
  focused: boolean
) {
  const inverse = selected && focused;
  if (hl.length === 0) {
    return <Text color={baseColor} inverse={inverse}>{label}</Text>;
  }
  const set = new Set(hl);
  const parts: React.ReactNode[] = [];
  let buf = '';
  let bufHi = false;
  for (let i = 0; i < label.length; i++) {
    const isHi = set.has(i);
    if (isHi !== bufHi && buf.length) {
      parts.push(
        <Text key={`p-${i}`} color={bufHi ? C.highlight : baseColor} bold={bufHi} inverse={inverse}>
          {buf}
        </Text>
      );
      buf = '';
    }
    buf += label[i];
    bufHi = isHi;
  }
  if (buf.length) {
    parts.push(
      <Text key="p-end" color={bufHi ? C.highlight : baseColor} bold={bufHi} inverse={inverse}>
        {buf}
      </Text>
    );
  }
  return <>{parts}</>;
}

export function PaneFolders({
  entries,
  highlights,
  hotFlags,
  cursor,
  height,
  focused,
  query,
}: Props) {
  const reservedRows = query ? 5 : 4;
  const visible = Math.max(1, height - reservedRows);
  const half = Math.floor(visible / 2);
  let start = Math.max(0, cursor - half);
  let end = Math.min(entries.length, start + visible);
  start = Math.max(0, end - visible);
  const slice = entries.slice(start, end);

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={focused ? C.accent : C.textMuted}
      flexGrow={1}
      paddingX={1}
    >
      <Box justifyContent="space-between">
        <Text color={focused ? C.accent : C.textDim}>pastas</Text>
        <Text color={C.textMuted}>
          {entries.length > 0 ? `${cursor + 1}/${entries.length}` : ''}
        </Text>
      </Box>
      {entries.length === 0 ? (
        <Box marginTop={1}>
          <Text color={C.textMuted}>
            {query ? `nenhum match pra "${query}"` : 'pasta vazia'}
          </Text>
        </Box>
      ) : (
        slice.map((e, i) => {
          const idx = start + i;
          const selected = idx === cursor;
          const inverse = selected && focused;
          const hot = hotFlags[idx] ?? false;
          const cursorChar = selected ? GLYPH.cursor : GLYPH.cursorIdle;

          let baseColor: string;
          if (e.isParent) baseColor = C.textDim;
          else if (selected && focused) baseColor = C.accent;
          else if (e.isDir) baseColor = e.isHidden ? C.dirDim : C.dir;
          else baseColor = C.file;

          const label = e.isParent ? '..' : e.isDir ? `${e.name}/` : e.name;
          const hl = highlights[idx] ?? [];
          return (
            <Box key={`${idx}-${e.name}`}>
              <Text color={inverse ? C.accent : C.textMuted}>{cursorChar}</Text>
              <Text color={hot ? C.hot : C.textMuted} inverse={inverse}>
                {hot ? GLYPH.hot + ' ' : '  '}
              </Text>
              {renderName(label, hl, baseColor, selected, focused)}
            </Box>
          );
        })
      )}
      {query && (
        <Box marginTop={1}>
          <Text color={C.accent}>{GLYPH.search} </Text>
          <Text color={C.text}>{query}</Text>
          <Text color={C.accent}>▌</Text>
        </Box>
      )}
    </Box>
  );
}
