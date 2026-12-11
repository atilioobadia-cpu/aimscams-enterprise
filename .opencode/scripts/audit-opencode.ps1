[CmdletBinding()]
param(
    [string]$ProjectRoot = (Get-Location).Path
)

$ErrorActionPreference = "Continue"

function Write-Section([string]$Title) {
    Write-Output ""
    Write-Output ("=" * 78)
    Write-Output $Title
    Write-Output ("=" * 78)
}

function Get-FrontmatterValue([string]$Path, [string]$Key) {
    try {
        $raw = Get-Content -LiteralPath $Path -Raw
        if ($raw -match '(?s)\A---\s*(.*?)\s*---') {
            $fm = $Matches[1]
            $m = [regex]::Match($fm, "(?m)^\s*$([regex]::Escape($Key))\s*:\s*(.+?)\s*$")
            if ($m.Success) { return $m.Groups[1].Value.Trim().Trim('"', "'") }
        }
    } catch {}
    return ""
}

function Get-MarkdownInventory([string]$Root, [string]$Pattern) {
    if (-not (Test-Path -LiteralPath $Root)) {
        Write-Output "  (directory not found) $Root"
        return
    }
    Get-ChildItem -LiteralPath $Root -Recurse -File -Filter $Pattern -ErrorAction SilentlyContinue |
        Sort-Object FullName |
        ForEach-Object {
            $name = Get-FrontmatterValue $_.FullName "name"
            $description = Get-FrontmatterValue $_.FullName "description"
            $mode = Get-FrontmatterValue $_.FullName "mode"
            $relative = $_.FullName
            if (-not $name) { $name = [System.IO.Path]::GetFileNameWithoutExtension($_.FullName) }
            Write-Output ("  file={0} | name={1} | mode={2} | description={3}" -f $relative, $name, $mode, $description)
        }
}

Write-Section "AIMSCams OpenCode read-only audit"
Write-Output ("Timestamp: {0}" -f (Get-Date).ToString("s"))
Write-Output ("Project root: {0}" -f (Resolve-Path -LiteralPath $ProjectRoot -ErrorAction SilentlyContinue))
Write-Output "This script reports paths and metadata only. It does not print configuration values or secrets."

Write-Section "OpenCode executable"
$oc = Get-Command opencode -ErrorAction SilentlyContinue
if ($oc) {
    Write-Output ("Executable: {0}" -f $oc.Source)
    try { & opencode --version 2>&1 | ForEach-Object { Write-Output $_ } } catch { Write-Output "Version command unavailable." }
} else {
    Write-Output "opencode command not found on PATH."
}

$homeDir = $env:USERPROFILE
$globalDir = Join-Path $homeDir ".config\opencode"
$configs = @(
    (Join-Path $globalDir "opencode.json"),
    (Join-Path $globalDir "opencode.jsonc"),
    (Join-Path $homeDir "opencode.json"),
    (Join-Path $ProjectRoot "opencode.json"),
    (Join-Path $ProjectRoot "opencode.jsonc"),
    (Join-Path $ProjectRoot ".opencode\opencode.json"),
    (Join-Path $ProjectRoot ".opencode\opencode.jsonc")
)

Write-Section "Configuration file inventory (values intentionally omitted)"
foreach ($path in $configs) {
    if (Test-Path -LiteralPath $path) {
        $item = Get-Item -LiteralPath $path
        $raw = Get-Content -LiteralPath $path -Raw
        $keys = [regex]::Matches($raw, '"(?<key>[^"]+)"\s*:') |
            ForEach-Object { $_.Groups["key"].Value } |
            Sort-Object -Unique
        Write-Output ("FOUND: {0}" -f $path)
        Write-Output ("  LastWriteTime: {0}" -f $item.LastWriteTime.ToString("s"))
        Write-Output ("  JSON property names only: {0}" -f ($keys -join ", "))
    } else {
        Write-Output ("NOT FOUND: {0}" -f $path)
    }
}

Write-Section "Agent definitions"
Get-MarkdownInventory (Join-Path $globalDir "agents") "*.md"
Get-MarkdownInventory (Join-Path $ProjectRoot ".opencode\agents") "*.md"

Write-Section "Authoritative project documents"
$projectDocs = @(
    (Join-Path $ProjectRoot "AGENTS.md"),
    (Join-Path $ProjectRoot "CONSTRAINTS.md"),
    (Join-Path $ProjectRoot "access-rules.md"),
    (Join-Path $ProjectRoot "financial-rules.md"),
    (Join-Path $ProjectRoot "authentication-execution.md"),
    (Join-Path $ProjectRoot "ui-direction.md"),
    (Join-Path $ProjectRoot "regulatory-profile-design.md"),
    (Join-Path $ProjectRoot "staff-access-implementation.md"),
    (Join-Path $ProjectRoot "toolchain-check.md"),
    (Join-Path $ProjectRoot "docs\replication\REPLICATION_PLAN.md"),
    (Join-Path $ProjectRoot "docs\replication\EXECUTION_MASTER_PLAN.md"),
    (Join-Path $ProjectRoot "docs\replication\BLOCKERS_AND_DECISIONS.md"),
    (Join-Path $ProjectRoot "docs\replication\ACCEPTANCE_REGISTER.md"),
    (Join-Path $ProjectRoot "docs\local\audits\DEEP-AUDIT.md")
)
foreach ($path in $projectDocs) {
    if (Test-Path -LiteralPath $path) {
        $item = Get-Item -LiteralPath $path
        Write-Output ("FOUND: {0} (LastWriteTime: {1})" -f $path, $item.LastWriteTime.ToString("s"))
    } else {
        Write-Output ("NOT FOUND: {0}" -f $path)
    }
}

Write-Section "Skill definitions"
$skillRoots = @(
    (Join-Path $globalDir "skills"),
    (Join-Path $homeDir ".agents\skills"),
    (Join-Path $homeDir ".claude\skills"),
    (Join-Path $ProjectRoot ".opencode\skills"),
    (Join-Path $ProjectRoot ".agents\skills"),
    (Join-Path $ProjectRoot ".claude\skills")
)
foreach ($root in $skillRoots) {
    Write-Output ("Root: {0}" -f $root)
    if (Test-Path -LiteralPath $root) {
        Get-ChildItem -LiteralPath $root -Recurse -File -Filter "SKILL.md" -ErrorAction SilentlyContinue |
            Sort-Object FullName |
            ForEach-Object {
                $name = Get-FrontmatterValue $_.FullName "name"
                $description = Get-FrontmatterValue $_.FullName "description"
                Write-Output ("  file={0} | name={1} | description={2}" -f $_.FullName, $name, $description)
            }
    } else {
        Write-Output "  (directory not found)"
    }
}

Write-Section "Plugin directories"
$pluginRoots = @(
    (Join-Path $globalDir "plugins"),
    (Join-Path $ProjectRoot ".opencode\plugins")
)
foreach ($root in $pluginRoots) {
    Write-Output ("Root: {0}" -f $root)
    if (Test-Path -LiteralPath $root) {
        Get-ChildItem -LiteralPath $root -Force -ErrorAction SilentlyContinue |
            ForEach-Object { Write-Output ("  {0} [{1}]" -f $_.Name, $(if ($_.PSIsContainer) { "directory" } else { "file" })) }
    } else {
        Write-Output "  (directory not found)"
    }
}

Write-Section "MCP server inventory"
if ($oc) {
    try {
        # OpenCode's list command reports configured servers and connection status.
        & opencode mcp list 2>&1 | ForEach-Object {
            $line = [string]$_
            if ($line -match '(?i)(token|secret|password|api[_-]?key|authorization|bearer)') {
                Write-Output "[REDACTED: line contains a possible secret]"
            } else {
                Write-Output $line
            }
        }
    } catch {
        Write-Output "MCP listing failed or is unsupported by this CLI version."
    }
} else {
    Write-Output "Skipped: OpenCode executable unavailable."
}

Write-Section "Git working state"
$git = Get-Command git -ErrorAction SilentlyContinue
if ($git -and (Test-Path -LiteralPath (Join-Path $ProjectRoot ".git"))) {
    Push-Location $ProjectRoot
    try {
        & git status --short 2>&1 | ForEach-Object { Write-Output $_ }
        Write-Output ("Branch: " + (& git branch --show-current))
    } finally {
        Pop-Location
    }
} else {
    Write-Output "Git repository not detected at ProjectRoot."
}

Write-Section "Audit complete"
Write-Output "No files were created, edited, deleted or installed by this script."
Write-Output "Review the output before allowing any agent/configuration changes."
