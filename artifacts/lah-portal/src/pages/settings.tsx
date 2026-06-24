import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Check, Copy, Download } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

// NOTE: PowerShell backtick (`) must NOT appear in these strings — it would end the
// JS template literal. All PS newlines use [char]0x0A, line-breaks use splatting,
// and quoted args use [char]34 (double-quote character).

const RUNNER_SCRIPT = `# LAH-ScriptRunner.ps1
# Polls the database every 5 seconds for Pending jobs, executes them via
# Invoke-Command against the target computer, and writes results back.
#
# Prerequisites (handled by Install-LAHScriptRunner.ps1):
#   - Npgsql.dll in the same folder as this script
#   - .env file in the same folder containing DATABASE_URL=<conn string>
#   - WinRM enabled and firewall open on target PCs (TCP 5985/5986)
param([string]$DatabaseUrl)

Set-StrictMode   -Version Latest
$ErrorActionPreference = "Continue"

$ScriptDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$NL        = [char]0x0A   # newline without using PS backtick

# -- Load DATABASE_URL from .env if not supplied as parameter -----------------
if (-not $DatabaseUrl) {
    $envFile = Join-Path $ScriptDir ".env"
    if (Test-Path $envFile) {
        Get-Content $envFile | ForEach-Object {
            if ($_ -match "^DATABASE_URL=(.+)$") { $DatabaseUrl = $Matches[1] }
        }
    }
}
if (-not $DatabaseUrl) {
    throw "DATABASE_URL not set. Run Install-LAHScriptRunner.ps1 first, or pass -DatabaseUrl."
}

# -- Load Npgsql --------------------------------------------------------------
Add-Type -Path (Join-Path $ScriptDir "Npgsql.dll")

function Get-DbConnection {
    $c = New-Object Npgsql.NpgsqlConnection($DatabaseUrl)
    $c.Open()
    return $c
}

function Send-Heartbeat([Npgsql.NpgsqlConnection]$conn) {
    $sql = "INSERT INTO runner_heartbeats (id, checked_in_at) " +
           "VALUES (1, NOW()) " +
           "ON CONFLICT (id) DO UPDATE SET checked_in_at = NOW()"
    $cmd = $conn.CreateCommand()
    $cmd.CommandText = $sql
    $cmd.ExecuteNonQuery() | Out-Null
}

function Get-NextJob([Npgsql.NpgsqlConnection]$conn) {
    $sql = "UPDATE jobs " +
           "SET status = 'Running', started_at = NOW() " +
           "WHERE id = ( " +
           "    SELECT id FROM jobs WHERE status = 'Pending' " +
           "    ORDER BY submitted_at ASC LIMIT 1 FOR UPDATE SKIP LOCKED " +
           ") " +
           "RETURNING id, script_id, target_computer, parameters::text"
    $cmd            = $conn.CreateCommand()
    $cmd.CommandText = $sql
    $reader         = $cmd.ExecuteReader()
    if (-not $reader.Read()) { $reader.Close(); return $null }
    $job = @{
        Id             = $reader.GetGuid(0).ToString()
        ScriptId       = $reader.GetGuid(1).ToString()
        TargetComputer = $reader.GetString(2)
        Parameters     = $reader.GetString(3)
    }
    $reader.Close()
    return $job
}

function Get-ScriptBody([Npgsql.NpgsqlConnection]$conn, [string]$scriptId) {
    $cmd             = $conn.CreateCommand()
    $cmd.CommandText = "SELECT script_body FROM scripts WHERE id = @id"
    $cmd.Parameters.AddWithValue("id", [Guid]$scriptId) | Out-Null
    return $cmd.ExecuteScalar()
}

function Save-JobResult {
    param(
        [Npgsql.NpgsqlConnection]$conn,
        [string]$jobId,
        [string]$status,
        [string]$output,
        [string]$errorOutput,
        [int]$exitCode
    )
    $cmd = $conn.CreateCommand()
    $cmd.CommandText = "UPDATE jobs " +
        "SET status = @status, completed_at = NOW(), " +
        "    duration_seconds = EXTRACT(EPOCH FROM (NOW() - started_at))::int " +
        "WHERE id = @id"
    $cmd.Parameters.AddWithValue("status", $status)    | Out-Null
    $cmd.Parameters.AddWithValue("id",     [Guid]$jobId) | Out-Null
    $cmd.ExecuteNonQuery() | Out-Null

    $cmd2 = $conn.CreateCommand()
    $cmd2.CommandText = "INSERT INTO job_results (id, job_id, output, error_output, exit_code) " +
        "VALUES (gen_random_uuid(), @jobId, @output, @errOut, @exitCode)"
    $cmd2.Parameters.AddWithValue("jobId",   [Guid]$jobId)      | Out-Null
    $cmd2.Parameters.AddWithValue("output",  ($output ?? ""))   | Out-Null
    $cmd2.Parameters.AddWithValue("errOut",  ($errorOutput ?? "")) | Out-Null
    $cmd2.Parameters.AddWithValue("exitCode", $exitCode)        | Out-Null
    $cmd2.ExecuteNonQuery() | Out-Null
}

# -- Main polling loop --------------------------------------------------------
Write-Host "[LAH Runner] Started $(Get-Date). Polling every 5 s. Press Ctrl+C to stop."

while ($true) {
    try {
        $conn = Get-DbConnection
        Send-Heartbeat $conn

        $job = Get-NextJob $conn
        if ($job) {
            $ts = Get-Date -Format "HH:mm:ss"
            Write-Host "[$ts] Picked up job $($job.Id) on $($job.TargetComputer)"

            $body   = Get-ScriptBody $conn $job.ScriptId
            $params = $job.Parameters | ConvertFrom-Json -AsHashtable

            # Build variable block (no backtick newlines — use [char]0x0A)
            $varLines = $params.GetEnumerator() |
                ForEach-Object { '$' + $_.Key + " = '" + $_.Value + "'" }
            $varBlock   = $varLines -join $NL
            $fullScript = if ($varBlock) {
                $varBlock + $NL + $NL + $body
            } else {
                $body
            }

            $output = ""; $errorOutput = ""; $exitCode = 0
            try {
                $sb     = [scriptblock]::Create($fullScript)
                $result = Invoke-Command -ComputerName $job.TargetComputer -ScriptBlock $sb -ErrorAction Stop
                $output = ($result | Out-String).Trim()
            } catch {
                $errorOutput = $_.ToString()
                $exitCode    = 1
            }

            $finalStatus = if ($exitCode -eq 0) { "Completed" } else { "Failed" }
            $saveParams = @{
                conn        = $conn
                jobId       = $job.Id
                status      = $finalStatus
                output      = $output
                errorOutput = $errorOutput
                exitCode    = $exitCode
            }
            Save-JobResult @saveParams

            Write-Host "[$ts] Job $($job.Id) -> $finalStatus"
        }

        $conn.Close()
    } catch {
        Write-Warning "Runner loop error: $_"
        try { if ($conn) { $conn.Close() } } catch {}
    }
    Start-Sleep -Seconds 5
}
`.trim();

const INSTALL_SCRIPT = `#Requires -RunAsAdministrator
<#
.SYNOPSIS
    LAH Script Runner - One-time Setup
.DESCRIPTION
    1. Enables WinRM / PowerShell Remoting
    2. Adds this PC's hostname to WinRM TrustedHosts (allows remoting by name)
    3. Opens Windows Firewall for WinRM on TCP 5985 and 5986
    4. Downloads Npgsql (PostgreSQL .NET driver) to InstallPath
    5. Writes DATABASE_URL to InstallPath\\.env
    6. Registers a Windows Scheduled Task that runs LAH-ScriptRunner.ps1
       at logon using the current user's credentials

BEFORE RUNNING:
    Place both Install-LAHScriptRunner.ps1 AND LAH-ScriptRunner.ps1
    in the same folder, then run this script as Administrator.
    LAH-ScriptRunner.ps1 is available on the portal Settings page.

.PARAMETER DatabaseUrl
    PostgreSQL connection string. Prompted interactively if omitted.
.PARAMETER InstallPath
    Destination folder. Default: C:\\LAH
.PARAMETER TaskName
    Scheduled Task name. Default: LAH Script Runner
#>
param(
    [string]$DatabaseUrl = $env:DATABASE_URL,
    [string]$InstallPath = "C:\\LAH",
    [string]$TaskName    = "LAH Script Runner"
)

Set-StrictMode -Version Latest
$ErrorActionPreference = "Stop"

function Write-Step([int]$n, [string]$msg) { Write-Host "[$n/6] $msg" -ForegroundColor Cyan }
function Write-OK([string]$msg)            { Write-Host "      OK  : $msg" -ForegroundColor Green }
function Write-Skip([string]$msg)          { Write-Host "      SKIP: $msg" -ForegroundColor DarkGray }

# -- 0. Prompt for missing DATABASE_URL ----------------------------------------
if (-not $DatabaseUrl) {
    $DatabaseUrl = Read-Host "Enter your PostgreSQL connection string (DATABASE_URL)"
}
if (-not $DatabaseUrl) { throw "DATABASE_URL is required." }

# -- 1. Enable PowerShell Remoting / WinRM -------------------------------------
Write-Step 1 "Enabling PowerShell Remoting (WinRM)"
Enable-PSRemoting -Force -SkipNetworkProfileCheck | Out-Null
Set-WSManInstance WinRM/Config/Winrs -ValueSet @{ MaxMemoryPerShellMB = 1024 } | Out-Null
Write-OK "WinRM started and configured"

# -- 2. Allow this PC's name in TrustedHosts -----------------------------------
Write-Step 2 "Allowing network traffic for this PC: $env:COMPUTERNAME"
$current = (Get-Item WSMan:\\localhost\\Client\\TrustedHosts).Value
if ($current -eq "*") {
    Write-Skip "TrustedHosts is already wildcard (*)"
} elseif ($current -notmatch [regex]::Escape($env:COMPUTERNAME)) {
    $newVal = if ($current) { "$current,$env:COMPUTERNAME" } else { $env:COMPUTERNAME }
    Set-Item WSMan:\\localhost\\Client\\TrustedHosts -Value $newVal -Force
    Write-OK "Added $env:COMPUTERNAME to TrustedHosts"
} else {
    Write-Skip "$env:COMPUTERNAME already in TrustedHosts"
}

# -- 3. Open WinRM firewall ports (5985 HTTP, 5986 HTTPS) ---------------------
Write-Step 3 "Opening Windows Firewall for WinRM (TCP 5985 / 5986)"
foreach ($port in 5985, 5986) {
    $ruleName = "LAH WinRM TCP $port"
    if (Get-NetFirewallRule -DisplayName $ruleName -ErrorAction SilentlyContinue) {
        Write-Skip "$ruleName already exists"
    } else {
        New-NetFirewallRule -DisplayName $ruleName -Direction Inbound -Protocol TCP -LocalPort $port -Action Allow -Profile Any | Out-Null
        Write-OK "Created firewall rule: $ruleName"
    }
}

# -- 4. Download Npgsql (PostgreSQL .NET driver) --------------------------------
Write-Step 4 "Downloading Npgsql to $InstallPath"
New-Item -ItemType Directory -Path $InstallPath -Force | Out-Null
$dllDest = Join-Path $InstallPath "Npgsql.dll"
if (Test-Path $dllDest) {
    Write-Skip "Npgsql.dll already present at $dllDest"
} else {
    $pkg  = Join-Path $env:TEMP "Npgsql.nupkg"
    $extr = Join-Path $env:TEMP "NpgsqlPkg"
    Invoke-WebRequest "https://www.nuget.org/api/v2/package/Npgsql/8.0.1" -OutFile $pkg -UseBasicParsing
    Expand-Archive $pkg -DestinationPath $extr -Force
    $dll = Get-ChildItem (Join-Path $extr "lib\\net8.0\\Npgsql.dll") | Select-Object -First 1
    Copy-Item $dll.FullName $dllDest
    Write-OK "Npgsql.dll installed to $dllDest"
}

# -- 5. Write .env and copy runner script --------------------------------------
Write-Step 5 "Writing configuration and runner script to $InstallPath"

Set-Content -Path (Join-Path $InstallPath ".env") -Value "DATABASE_URL=$DatabaseUrl" -Encoding UTF8
Write-OK ".env written (contains DATABASE_URL)"

$runnerSrc  = Join-Path $PSScriptRoot "LAH-ScriptRunner.ps1"
$runnerDest = Join-Path $InstallPath  "LAH-ScriptRunner.ps1"
if (-not (Test-Path $runnerSrc)) {
    throw "LAH-ScriptRunner.ps1 not found next to this script. Download it from the portal Settings page and place it in the same folder."
}
Copy-Item $runnerSrc $runnerDest -Force
Write-OK "LAH-ScriptRunner.ps1 copied to $InstallPath"

# -- 6. Register Windows Scheduled Task ----------------------------------------
Write-Step 6 "Registering Scheduled Task: '$TaskName'"

$currentUser = [System.Security.Principal.WindowsIdentity]::GetCurrent().Name
$psExe       = Join-Path $env:SystemRoot "System32\\WindowsPowerShell\\v1.0\\powershell.exe"

# Build the argument string without backtick-quoting (use [char]34 = double-quote)
$q      = [char]34
$psArgs = "-NonInteractive -WindowStyle Hidden -ExecutionPolicy Bypass -File $q$runnerDest$q"

$action    = New-ScheduledTaskAction -Execute $psExe -Argument $psArgs
$trigger   = New-ScheduledTaskTrigger -AtLogOn -User $currentUser
$principal = New-ScheduledTaskPrincipal -UserId $currentUser -LogonType Interactive -RunLevel Highest

$settingsParams = @{
    AllowStartIfOnBatteries    = $true
    DontStopIfGoingOnBatteries = $true
    StartWhenAvailable         = $true
    RestartCount               = 5
    RestartInterval            = (New-TimeSpan -Minutes 1)
    ExecutionTimeLimit         = ([TimeSpan]::Zero)
}
$settings = New-ScheduledTaskSettingsSet @settingsParams

$taskParams = @{
    TaskName  = $TaskName
    Action    = $action
    Trigger   = $trigger
    Settings  = $settings
    Principal = $principal
    Force     = $true
}
Register-ScheduledTask @taskParams | Out-Null
Write-OK "Scheduled Task '$TaskName' registered for $currentUser (runs at logon)"

Write-Host ""
Write-Host "Setup complete!" -ForegroundColor Green
Write-Host "  Installed to  : $InstallPath"
Write-Host "  Task name     : $TaskName"
Write-Host "  Runs as       : $currentUser (at logon)"
Write-Host ""
Write-Host "To start the runner right now without logging off:" -ForegroundColor Yellow
Write-Host "  Start-ScheduledTask -TaskName '$TaskName'" -ForegroundColor Yellow
Write-Host ""
Write-Host "Watch the portal's System Health widget -- it goes Online once the runner checks in."
`.trim();

function CodeBlock({ content, filename }: { content: string; filename: string }) {
  const [copied, setCopied] = useState(false);
  const { toast } = useToast();

  const handleCopy = async () => {
    await navigator.clipboard.writeText(content);
    setCopied(true);
    toast({ title: "Copied to clipboard", description: filename });
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="relative">
      <div className="flex items-center justify-between bg-muted/60 border border-border rounded-t-md px-4 py-2">
        <span className="text-xs font-mono text-muted-foreground">{filename}</span>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={handleDownload}>
            <Download className="mr-1 h-3 w-3" /> Download
          </Button>
          <Button variant="ghost" size="sm" className="h-7 px-2 text-xs" onClick={handleCopy}>
            {copied
              ? <><Check className="mr-1 h-3 w-3 text-green-500" /> Copied</>
              : <><Copy className="mr-1 h-3 w-3" /> Copy</>
            }
          </Button>
        </div>
      </div>
      <pre className="bg-[#0d1117] border border-t-0 border-border rounded-b-md p-4 text-xs font-mono text-[#e6edf3] overflow-auto max-h-[520px] leading-relaxed whitespace-pre">
        <code>{content}</code>
      </pre>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">Settings</h1>
        <p className="text-muted-foreground mt-1">Configure your automation portal.</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Script Runner Setup</CardTitle>
          <CardDescription>
            Deploy the Script Runner to a Windows PC on your network. Copy or download
            both files, place them in the same folder, then run the installer once as
            Administrator. It configures WinRM, firewall, Npgsql, and registers a
            Scheduled Task that auto-starts the runner at logon.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <Tabs defaultValue="installer">
            <TabsList>
              <TabsTrigger value="installer">Install-LAHScriptRunner.ps1</TabsTrigger>
              <TabsTrigger value="runner">LAH-ScriptRunner.ps1</TabsTrigger>
            </TabsList>

            <TabsContent value="installer" className="space-y-3 mt-4">
              <ol className="text-sm text-muted-foreground list-decimal list-inside space-y-1 pl-1">
                <li>Download <span className="text-foreground font-medium">both</span> scripts below and place them in the same folder (e.g. <code className="bg-muted px-1 rounded text-xs">C:\LAH-Setup</code>)</li>
                <li>Open PowerShell <span className="text-foreground font-medium">as Administrator</span> and run the installer</li>
                <li>Enter your <code className="bg-muted px-1 rounded text-xs">DATABASE_URL</code> when prompted</li>
                <li>Start the task immediately: <code className="bg-muted px-1 rounded text-xs">Start-ScheduledTask -TaskName "LAH Script Runner"</code></li>
                <li>The System Health widget on the dashboard goes <span className="text-green-500 font-medium">Online</span> once the runner checks in</li>
              </ol>
              <p className="text-xs text-muted-foreground">
                What the installer does: enables WinRM, adds this PC's hostname to TrustedHosts, opens TCP 5985/5986 in Windows Firewall, downloads Npgsql, and registers a Scheduled Task running at logon under the current user account.
              </p>
              <CodeBlock content={INSTALL_SCRIPT} filename="Install-LAHScriptRunner.ps1" />
            </TabsContent>

            <TabsContent value="runner" className="space-y-3 mt-4">
              <p className="text-sm text-muted-foreground">
                The runner that the installer copies to <code className="bg-muted px-1 rounded text-xs">C:\LAH\LAH-ScriptRunner.ps1</code>.
                It polls the database every 5 seconds, claims Pending jobs with a row-level lock,
                executes them via <code className="bg-muted px-1 rounded text-xs">Invoke-Command</code> on the target computer,
                and writes output, errors, and timing back. Download this alongside the installer.
              </p>
              <CodeBlock content={RUNNER_SCRIPT} filename="LAH-ScriptRunner.ps1" />
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
}
