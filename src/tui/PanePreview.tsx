import React from 'react';
import { Box, Text } from 'ink';
import * as path from 'node:path';
import type { Entry } from '../fs/list.ts';
import { C } from './styles.ts';

type Props = {
  items: Entry[] | null;
  loading: boolean;
  height: number;
  width: number;
  pathLabel: string;
};

export function PanePreview({ items, loading, height, width, pathLabel }: Props) {
  const visible = Math.max(1, height - 4);
  const slice = items?.slice(0, visible) ?? [];
  const more = (items?.length ?? 0) - slice.length;
  const tail = pathLabel ? path.basename(pathLabel) || pathLabel : '';

  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor={C.textMuted}
      width={width}
      paddingX={1}
    >
      <Text color={C.textDim}>preview</Text>
      <Text color={C.textMuted} wrap="truncate-end">
        {tail}
      </Text>
      {loading ? (
        <Text color={C.textMuted}>…</Text>
      ) : items === null ? (
        <Box marginTop={1}>
          <Text color={C.textMuted}>selecione uma pasta</Text>
        </Box>
      ) : items.length === 0 ? (
        <Box marginTop={1}>
          <Text color={C.textMuted}>vazio</Text>
        </Box>
      ) : (
        <>
          {slice.map((e, i) => (
            <Text
              key={`${i}-${e.name}`}
              color={e.isDir ? (e.isHidden ? C.dirDim : C.dir) : C.file}
              wrap="truncate"
            >
              {e.isDir ? `${e.name}/` : e.name}
            </Text>
          ))}
          {more > 0 && <Text color={C.textMuted}>+{more} mais</Text>}
        </>
      )}
    </Box>
  );
}
