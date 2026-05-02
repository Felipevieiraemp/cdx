#!/usr/bin/env bun
import React from 'react';
import { render } from 'ink';
import * as path from 'node:path';
import { App } from './tui/App.tsx';
import * as frecency from './frecency/store.ts';

async function main() {
  const args = process.argv.slice(2);

  if (args[0] === 'init') {
    const { printShellInit } = await import('./shellinit/index.ts');
    printShellInit(args[1]);
    return;
  }

  if (args[0] === '--help' || args[0] === '-h') {
    process.stderr.write(
      [
        'cdx - a picker-wheel folder navigator by Noar.Company',
        '',
        'Usage:',
        '  cdx                       open the picker at the current directory',
        '  cdx <query>               open with a query pre-filled in fuzzy',
        '  cdx init <shell>          print the shell wrapper to paste in profile',
        '  cdx --prune               remove dead paths from the frecency database',
        '  cdx --help                show this help',
        '',
        'Inside the TUI:',
        '  arrows  navigate / enter / back     tab     toggle drives <-> folders',
        '  Enter   confirm and cd              Esc     clear search / quit',
        '  Ctrl+N  create a new folder here    Ctrl+H  toggle hidden files',
        '  /any    fuzzy filter',
        '',
        'Setup (paste in your shell profile):',
        '  bash:        eval "$(cdx init bash)"',
        '  zsh:         eval "$(cdx init zsh)"',
        '  fish:        cdx init fish | source',
        '  powershell:  cdx init powershell | Out-String | Invoke-Expression',
        '',
      ].join('\n')
    );
    return;
  }

  if (args[0] === '--prune') {
    const db = await frecency.load();
    const pruned = await frecency.pruneMissing(db);
    await frecency.save(pruned);
    const removed = Object.keys(db.entries).length - Object.keys(pruned.entries).length;
    process.stderr.write(`pruned ${removed} dead path(s)\n`);
    return;
  }

  const initialQuery = args[0] && !args[0].startsWith('-') ? args[0] : undefined;
  const startDir = path.resolve(process.cwd());
  let chosen: string | null = null;

  const ink = render(
    React.createElement(App, {
      startDir,
      initialQuery,
      onSelect: (p) => {
        chosen = p;
      },
      onCancel: () => {
        chosen = null;
      },
    }),
    {
      stdout: process.stderr as unknown as NodeJS.WriteStream,
      stdin: process.stdin,
      exitOnCtrlC: false,
    }
  );

  await ink.waitUntilExit();

  if (chosen) {
    try {
      await frecency.bump(chosen);
    } catch {}
    const outFile = process.env.CDX_OUT_FILE;
    if (outFile) {
      const { writeFile } = await import('node:fs/promises');
      try {
        await writeFile(outFile, chosen, 'utf8');
      } catch {}
    } else {
      process.stdout.write(chosen + '\n');
    }
    process.exit(0);
  } else {
    process.exit(1);
  }
}

main().catch((e) => {
  process.stderr.write(`cdx: ${e?.message ?? e}\n`);
  process.exit(2);
});
