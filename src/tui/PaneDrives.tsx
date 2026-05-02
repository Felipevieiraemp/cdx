import React from 'react';
import { Box, Text } from 'ink';
import type { Drive } from '../fs/drives.ts';
import { C, GLYPH } from './styles.ts';

type Props = {
  drives: Drive[];
  cursor: number;
  height: number;
  focused: boolean;
};

export function PaneDrives({ drives, cursor, height, focused }: Props) {
  const visible = Math.max(1, height - 3);
  const half = Math.floor(visible / 2);
  let start = Math.max(0, cursor - half);
  let end = Math.min(drives.length, start + visible);
  start = Math.max(0, end - visible);
  const slice = drives.slice(start, end);

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={focused ? C.accent : C.textMuted}
      width={16}
      paddingX={1}
    >
      <Text color={focused ? C.accent : C.textDim}>drives</Text>
      {slice.map((d, i) => {
        const idx = start + i;
        const selected = idx === cursor;
        const cursorChar = selected ? GLYPH.cursor : GLYPH.cursorIdle;
        const isHome = d.label === '~';
        const glyph = isHome ? GLYPH.home : GLYPH.drive;
        return (
          <Box key={`${idx}-${d.label}`}>
            <Text color={selected && focused ? C.accent : C.textMuted}>{cursorChar}</Text>
            <Text color={selected ? (focused ? C.accent : C.text) : C.textDim} bold={selected && focused}>
              {glyph} {d.label}
            </Text>
          </Box>
        );
      })}
    </Box>
  );
}
