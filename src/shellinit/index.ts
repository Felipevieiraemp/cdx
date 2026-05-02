const BASH = `# cdx - cole no ~/.bashrc ou ~/.zshrc
cdx() {
  local tmp
  tmp="$(mktemp -t cdx-out.XXXXXX)" || return
  CDX_OUT_FILE="$tmp" command cdx "$@"
  local rc=$?
  if [ $rc -eq 0 ] && [ -s "$tmp" ]; then
    local d
    d="$(cat "$tmp")"
    [ -n "$d" ] && cd -- "$d"
  fi
  rm -f "$tmp"
  return $rc
}
`;

const FISH = `# cdx - cole em ~/.config/fish/config.fish
function cdx
    set -l tmp (mktemp -t cdx-out.XXXXXX)
    CDX_OUT_FILE=$tmp command cdx $argv
    set -l rc $status
    if test $rc -eq 0 -a -s "$tmp"
        set -l d (cat $tmp)
        if test -n "$d"
            cd $d
        end
    end
    rm -f $tmp
    return $rc
end
`;

const PWSH = `# cdx - cole no $PROFILE
function cdx {
    $exe = (Get-Command cdx.exe -ErrorAction SilentlyContinue).Source
    if (-not $exe) { Write-Error 'cdx.exe nao encontrado no PATH'; return }
    $tmp = [System.IO.Path]::GetTempFileName()
    $env:CDX_OUT_FILE = $tmp
    try {
        & $exe @args
        if ($LASTEXITCODE -eq 0 -and (Test-Path $tmp)) {
            $d = (Get-Content $tmp -Raw -ErrorAction SilentlyContinue)
            if ($d) { Set-Location -LiteralPath $d.Trim() }
        }
    } finally {
        Remove-Item $tmp -Force -ErrorAction SilentlyContinue
        $env:CDX_OUT_FILE = $null
    }
}
`;

export function printShellInit(shell: string | undefined): void {
  switch (shell) {
    case 'bash':
    case 'zsh':
      process.stdout.write(BASH);
      return;
    case 'fish':
      process.stdout.write(FISH);
      return;
    case 'powershell':
    case 'pwsh':
      process.stdout.write(PWSH);
      return;
    default:
      process.stderr.write('uso: cdx init <bash|zsh|fish|powershell>\n');
      process.exit(2);
  }
}
