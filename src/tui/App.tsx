import React, { useEffect, useMemo, useState } from 'react';
import { Box, Text, useApp, useInput, useStdout } from 'ink';
import * as path from 'node:path';
import { mkdir } from 'node:fs/promises';
import { listDir, type Entry } from '../fs/list.ts';
import { listDrives, findDriveIndex, type Drive } from '../fs/drives.ts';
import { fuzzyMatch } from '../fs/fuzzy.ts';
import * as frecency from '../frecency/store.ts';
import { score as frecencyScore, type Db } from '../frecency/score.ts';
import { PaneFolders } from './PaneFolders.tsx';
import { PaneDrives } from './PaneDrives.tsx';
import { PanePreview } from './PanePreview.tsx';
import { ShimmerText, useShimmerFrame } from './Shimmer.tsx';
import { C, GLYPH } from './styles.ts';

type Props = {
  startDir: string;
  initialQuery?: string;
  onSelect: (path: string) => void;
  onCancel: () => void;
};

type Pane = 'drives' | 'folders';

const IS_MAC = process.platform === 'darwin';
const KEY_NEW = IS_MAC ? '⌃N' : 'Ctrl+N';

function pathSegments(p: string): string[] {
  if (process.platform === 'win32') {
    return p.split(/[\\/]+/).filter(Boolean);
  }
  const segs = p.split('/').filter(Boolean);
  return segs.length === 0 ? ['/'] : ['/', ...segs];
}

function sortByFrecency(entries: Entry[], db: Db): Entry[] {
  const now = Math.floor(Date.now() / 1000);
  const scored = entries.map((e) => {
    const rec = db.entries[e.fullPath];
    const s = rec ? frecencyScore(rec, now) : 0;
    return { e, s };
  });
  scored.sort((a, b) => {
    if (a.e.isParent !== b.e.isParent) return a.e.isParent ? -1 : 1;
    if (a.e.isDir !== b.e.isDir) return a.e.isDir ? -1 : 1;
    if (a.s !== b.s) return b.s - a.s;
    return a.e.name.localeCompare(b.e.name, undefined, { sensitivity: 'base' });
  });
  return scored.map((x) => x.e);
}

export function App({ startDir, initialQuery, onSelect, onCancel }: Props) {
  const { exit } = useApp();
  const { stdout } = useStdout();
  const [cwd, setCwd] = useState(startDir);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [folderCursor, setFolderCursor] = useState(0);
  const [drives, setDrives] = useState<Drive[]>([]);
  const [driveCursor, setDriveCursor] = useState(0);
  const [focus, setFocus] = useState<Pane>('folders');
  const [showHidden, setShowHidden] = useState(false);
  const [query, setQuery] = useState(initialQuery ?? '');
  const [error, setError] = useState<string | null>(null);
  const [db, setDb] = useState<Db>({ version: 1, entries: {} });
  const [previewItems, setPreviewItems] = useState<Entry[] | null>(null);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  useEffect(() => {
    listDrives().then((ds) => {
      setDrives(ds);
      setDriveCursor(findDriveIndex(ds, startDir));
    });
    frecency.load().then(setDb);
  }, [startDir]);

  useEffect(() => {
    let alive = true;
    listDir(cwd, { showHidden })
      .then((e) => {
        if (!alive) return;
        setEntries(sortByFrecency(e, db));
        setFolderCursor(0);
        setError(null);
      })
      .catch((e: Error) => alive && setError(e.message));
    return () => {
      alive = false;
    };
  }, [cwd, showHidden, db]);

  const { visibleEntries, highlights, hotFlags } = useMemo(() => {
    const filtered: Entry[] = [];
    const hls: number[][] = [];
    for (const e of entries) {
      if (query) {
        if (e.isParent) continue;
        const m = fuzzyMatch(query, e.name);
        if (!m) continue;
        filtered.push(e);
        hls.push(m.indices);
      } else {
        filtered.push(e);
        hls.push([]);
      }
    }
    const hot = filtered.map((e) => Boolean(db.entries[e.fullPath]) && !e.isParent);
    return { visibleEntries: filtered, highlights: hls, hotFlags: hot };
  }, [entries, query, db]);

  useEffect(() => {
    setFolderCursor((c) => Math.min(c, Math.max(0, visibleEntries.length - 1)));
  }, [visibleEntries.length]);

  useEffect(() => {
    const sel = visibleEntries[folderCursor];
    if (!sel?.isDir) {
      setPreviewItems(null);
      setPreviewLoading(false);
      return;
    }
    setPreviewLoading(true);
    let alive = true;
    const timer = setTimeout(() => {
      listDir(sel.fullPath, { showHidden: false })
        .then((items) => {
          if (!alive) return;
          setPreviewItems(items.filter((i) => !i.isParent));
          setPreviewLoading(false);
        })
        .catch(() => {
          if (!alive) return;
          setPreviewItems([]);
          setPreviewLoading(false);
        });
    }, 100);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [folderCursor, visibleEntries]);

  const finalize = (chosen: string) => {
    onSelect(chosen);
    exit();
  };

  const validateName = (name: string): string | null => {
    const t = name.trim();
    if (!t) return 'name required';
    if (t === '.' || t === '..') return 'reserved name';
    if (/[\\/:*?"<>|]/.test(t)) return 'invalid char';
    return null;
  };

  const confirmCreate = async () => {
    const trimmed = newName.trim();
    const err = validateName(trimmed);
    if (err) {
      setCreateError(err);
      return;
    }
    const target = path.join(cwd, trimmed);
    try {
      await mkdir(target);
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      setCreateError(msg.includes('EEXIST') ? 'already exists' : 'mkdir failed');
      return;
    }
    setCreating(false);
    setNewName('');
    setCreateError(null);
    const fresh = await listDir(cwd, { showHidden });
    const sorted = sortByFrecency(fresh, db);
    setEntries(sorted);
    const idx = sorted.findIndex((x) => x.name === trimmed);
    if (idx >= 0) setFolderCursor(idx);
  };

  const cancelCreate = () => {
    setCreating(false);
    setNewName('');
    setCreateError(null);
  };

  useInput((input, key) => {
    if (creating) {
      if (key.escape || (key.ctrl && input === 'c')) {
        cancelCreate();
        return;
      }
      if (key.return) {
        void confirmCreate();
        return;
      }
      if (key.backspace || key.delete) {
        setNewName((n) => n.slice(0, -1));
        setCreateError(null);
        return;
      }
      if (input && !key.ctrl && !key.meta && input.length === 1) {
        const code = input.charCodeAt(0);
        if (code >= 32 && code < 127) {
          setNewName((n) => n + input);
          setCreateError(null);
        }
      }
      return;
    }

    if (key.escape || (key.ctrl && input === 'c')) {
      if (query) {
        setQuery('');
        return;
      }
      onCancel();
      exit();
      return;
    }

    if (key.ctrl && input === 'n') {
      setCreating(true);
      setNewName('');
      setCreateError(null);
      return;
    }

    if (key.tab) {
      setFocus((f) => (f === 'folders' ? 'drives' : 'folders'));
      return;
    }

    if (focus === 'drives') {
      if (key.upArrow) {
        setDriveCursor((c) => (drives.length === 0 ? 0 : (c - 1 + drives.length) % drives.length));
        return;
      }
      if (key.downArrow) {
        setDriveCursor((c) => (drives.length === 0 ? 0 : (c + 1) % drives.length));
        return;
      }
      if (key.rightArrow) {
        const d = drives[driveCursor];
        if (d) {
          setCwd(d.path);
          setQuery('');
          setFocus('folders');
        }
        return;
      }
      if (key.return) {
        const d = drives[driveCursor];
        if (d) finalize(d.path);
        return;
      }
      return;
    }

    if (key.upArrow) {
      setFolderCursor((c) =>
        visibleEntries.length === 0 ? 0 : (c - 1 + visibleEntries.length) % visibleEntries.length
      );
      return;
    }
    if (key.downArrow) {
      setFolderCursor((c) =>
        visibleEntries.length === 0 ? 0 : (c + 1) % visibleEntries.length
      );
      return;
    }
    if (key.pageUp) {
      setFolderCursor((c) => Math.max(0, c - 10));
      return;
    }
    if (key.pageDown) {
      setFolderCursor((c) => Math.min(Math.max(0, visibleEntries.length - 1), c + 10));
      return;
    }
    if (key.rightArrow) {
      const sel = visibleEntries[folderCursor];
      if (sel?.isDir) {
        setCwd(sel.fullPath);
        setQuery('');
      }
      return;
    }
    if (key.leftArrow) {
      if (query) {
        setQuery((q) => q.slice(0, -1));
        return;
      }
      const idx = entries.findIndex((e) => e.isParent);
      if (idx >= 0) {
        const parent = entries[idx]!.fullPath;
        setCwd(parent);
      } else {
        setFocus('drives');
      }
      return;
    }
    if (key.return) {
      const sel = visibleEntries[folderCursor];
      if (sel?.isDir) {
        finalize(sel.fullPath);
      } else if (!sel) {
        finalize(cwd);
      }
      return;
    }
    if (key.backspace || key.delete) {
      if (query) setQuery((q) => q.slice(0, -1));
      return;
    }
    if (key.ctrl && input === 'h') {
      setShowHidden((v) => !v);
      return;
    }
    if (input && !key.ctrl && !key.meta && input.length === 1) {
      const code = input.charCodeAt(0);
      if (code >= 32 && code < 127) {
        setQuery((q) => q + input);
        return;
      }
    }
  });

  const cols = stdout?.columns ?? 80;
  const rows = stdout?.rows ?? 24;
  const paneHeight = Math.max(10, rows - 5);
  const driveWidth = 16;
  const showPreview = cols >= 90;
  const previewWidth = showPreview
    ? Math.max(22, Math.floor((cols - driveWidth) * 0.32))
    : 0;
  const segments = pathSegments(cwd);
  const frame = useShimmerFrame();

  return (
    <Box flexDirection="column" width={cols}>
      <Box paddingX={1} paddingY={0}>
        <ShimmerText
          text={`${GLYPH.spark} cdx · Noar.Company Ai Solutions`}
          frame={frame}
          trail={7}
        />
        <Text color={C.textMuted}>{'   '}</Text>
        {segments.map((seg, i) => {
          const last = i === segments.length - 1;
          return (
            <React.Fragment key={i}>
              {i > 0 && <Text color={C.textMuted}>{GLYPH.separator}</Text>}
              <Text color={last ? C.accent : C.textDim} bold={last}>
                {seg}
              </Text>
            </React.Fragment>
          );
        })}
        {error && <Text color={C.error}>{'  '}!{error}</Text>}
      </Box>
      <Box height={paneHeight}>
        <PaneDrives
          drives={drives}
          cursor={driveCursor}
          height={paneHeight}
          focused={focus === 'drives'}
        />
        <PaneFolders
          entries={visibleEntries}
          highlights={highlights}
          hotFlags={hotFlags}
          cursor={folderCursor}
          height={paneHeight}
          focused={focus === 'folders'}
          query={query}
        />
        {showPreview && (
          <PanePreview
            items={previewItems}
            loading={previewLoading}
            height={paneHeight}
            width={previewWidth}
            pathLabel={visibleEntries[folderCursor]?.fullPath ?? ''}
          />
        )}
      </Box>
      {creating ? (
        <Box paddingX={1}>
          <Text color={C.accent}>+ </Text>
          <Text color={C.textDim}>new folder in </Text>
          <Text color={C.text}>{path.basename(cwd) || cwd}</Text>
          <Text color={C.textDim}>: </Text>
          <Text color={C.text}>{newName}</Text>
          <Text color={C.accent}>▌</Text>
          {createError && (
            <>
              <Text color={C.textMuted}>{'   '}</Text>
              <Text color={C.error}>! {createError}</Text>
            </>
          )}
        </Box>
      ) : (
        <Box paddingX={1}>
          <Text color={C.textMuted}>
            <Text color={C.textDim}>↑↓</Text> navigate
            {'   '}
            <Text color={C.textDim}>→</Text> enter
            {'   '}
            <Text color={C.textDim}>←</Text> back
            {'   '}
            <Text color={C.textDim}>⏎</Text> cd
            {'   '}
            <Text color={C.textDim}>tab</Text> focus
            {'   '}
            <Text color={C.textDim}>/</Text> {query ? 'searching' : 'search'}
            {'   '}
            <Text color={C.textDim}>{KEY_NEW}</Text> new
            {'   '}
            <Text color={C.textDim}>esc</Text> quit
          </Text>
        </Box>
      )}
    </Box>
  );
}
