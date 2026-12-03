param(
    [ValidateSet('codex', 'claude')]
    [string]$Agent = 'codex',

    [Parameter(ValueFromRemainingArguments = $true)]
    [string[]]$AgentArgs
)

$ErrorActionPreference = 'Stop'
$env:HEADROOM_BEACON = 'off'
$env:RTK_TELEMETRY_DISABLED = '1'

Push-Location -LiteralPath $PSScriptRoot
try {
    headroom wrap $Agent --code-memory none --no-mcp -- @AgentArgs
    exit $LASTEXITCODE
} finally {
    Pop-Location
}
