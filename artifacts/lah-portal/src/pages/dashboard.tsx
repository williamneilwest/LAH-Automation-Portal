import { useState } from "react";
import { useGetDashboardStats, useGetRecentJobs, useGetSystemHealth } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Terminal, Activity, CheckCircle, XCircle, Clock, Info, Server, Plug, Shield, Play } from "lucide-react";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function AboutDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-2xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-xl">
            <Info className="h-5 w-5 text-primary" />
            About LAH Automation Portal
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-6 text-sm leading-relaxed">

          <section className="space-y-2">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Server className="h-4 w-4 text-primary" /> What is this app?
            </h3>
            <p className="text-muted-foreground">
              The <span className="text-foreground font-medium">LAH Automation Portal</span> is a centralized control plane for desktop support technicians.
              It lets you maintain a catalog of PowerShell scripts, submit them as jobs against target computers,
              run them in bulk via Batch Runs, and track every execution with a full audit trail — all from one web interface.
            </p>
            <ul className="list-disc list-inside text-muted-foreground space-y-1 pl-1">
              <li><span className="text-foreground">Script Library</span> — store, version, and organize your PowerShell scripts with variables</li>
              <li><span className="text-foreground">Jobs</span> — submit single-target jobs and monitor status in real time</li>
              <li><span className="text-foreground">Batch Runs</span> — run one script against dozens of computers sequentially</li>
              <li><span className="text-foreground">AD Tools</span> — one-click lookups for user info, computer info, and group membership</li>
              <li><span className="text-foreground">History &amp; Audit Log</span> — every action is recorded for compliance</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Plug className="h-4 w-4 text-primary" /> How it works
            </h3>
            <p className="text-muted-foreground">
              The portal itself <span className="text-foreground font-medium">never executes PowerShell directly</span>. Instead it uses a
              producer / consumer architecture:
            </p>
            <ol className="list-decimal list-inside text-muted-foreground space-y-1.5 pl-1">
              <li>A technician submits a job or batch run through the portal.</li>
              <li>The portal writes a <span className="text-foreground">Pending</span> record to the PostgreSQL database.</li>
              <li>The <span className="text-foreground">Script Runner</span> — a PowerShell process running on a machine inside your network — polls the database for Pending jobs.</li>
              <li>It picks up the job, executes the PowerShell script on the target computer, and writes the output, errors, exit code, and timestamps back to the database.</li>
              <li>The portal reflects the result in real time — no direct connection between the browser and the target PC is ever required.</li>
            </ol>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Shield className="h-4 w-4 text-primary" /> PowerShell permissions required
            </h3>
            <p className="text-muted-foreground">
              The Script Runner machine needs the following to execute scripts against remote computers:
            </p>
            <div className="bg-muted rounded-md p-3 font-mono text-xs space-y-1 text-foreground">
              <p className="text-muted-foreground"># Allow remote script execution (run once as Administrator)</p>
              <p>Set-ExecutionPolicy RemoteSigned -Scope LocalMachine</p>
              <p className="mt-2 text-muted-foreground"># Enable WinRM on each target computer (run on targets)</p>
              <p>Enable-PSRemoting -Force</p>
              <p className="mt-2 text-muted-foreground"># If targets are in a workgroup (not domain), add them to TrustedHosts</p>
              <p>Set-Item WSMan:\localhost\Client\TrustedHosts -Value "LAHD*" -Force</p>
            </div>
            <ul className="list-disc list-inside text-muted-foreground space-y-1 pl-1">
              <li>The runner service account must be a <span className="text-foreground">Domain Admin</span> or have delegated remote execution rights</li>
              <li>Firewall: TCP <span className="text-foreground">5985</span> (HTTP) or <span className="text-foreground">5986</span> (HTTPS) must be open between the runner and targets</li>
              <li>Scripts run via <code className="bg-muted px-1 rounded text-xs">Invoke-Command -ComputerName</code> with the <code className="bg-muted px-1 rounded text-xs">ComputerName</code> variable injected automatically</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-semibold text-base flex items-center gap-2">
              <Play className="h-4 w-4 text-primary" /> Deploying &amp; starting the Script Runner
            </h3>
            <p className="text-muted-foreground">
              Copy the Script Runner script to any Windows machine that can reach both the database and your target PCs, then run it:
            </p>
            <div className="bg-muted rounded-md p-3 font-mono text-xs space-y-1 text-foreground">
              <p className="text-muted-foreground"># 1. Install the Postgres driver (once)</p>
              <p>Install-Package Npgsql -Scope CurrentUser -Force</p>
              <p className="mt-2 text-muted-foreground"># 2. Set your connection string</p>
              <p>$env:DATABASE_URL = "postgresql://user:pass@host:5432/lah"</p>
              <p className="mt-2 text-muted-foreground"># 3. Start the runner (runs continuously, polls every 5 s)</p>
              <p>.\LAH-ScriptRunner.ps1</p>
            </div>
            <p className="text-muted-foreground">
              To run as a Windows service so it survives reboots:
            </p>
            <div className="bg-muted rounded-md p-3 font-mono text-xs space-y-1 text-foreground">
              <p className="text-muted-foreground"># Install NSSM (Non-Sucking Service Manager), then:</p>
              <p>nssm install LAHRunner "powershell.exe" "-File C:\LAH\LAH-ScriptRunner.ps1"</p>
              <p>nssm set LAHRunner AppEnvironmentExtra "DATABASE_URL=postgresql://..."</p>
              <p>nssm start LAHRunner</p>
            </div>
            <p className="text-muted-foreground">
              The runner sends a heartbeat to the database every poll cycle. The <span className="text-foreground">System Health</span> widget on this dashboard shows the last check-in time and marks the runner <span className="text-green-500 font-medium">Online</span> if it checked in within the last 2 minutes.
            </p>
          </section>

        </div>
      </DialogContent>
    </Dialog>
  );
}

export default function Dashboard() {
  const [aboutOpen, setAboutOpen] = useState(false);
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: health, isLoading: healthLoading } = useGetSystemHealth();
  const { data: recentJobs, isLoading: jobsLoading } = useGetRecentJobs({ limit: 5 });

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Pending": return <Badge variant="secondary" className="bg-amber-500/10 text-amber-500 hover:bg-amber-500/20">Pending</Badge>;
      case "Running": return <Badge variant="secondary" className="bg-blue-500/10 text-blue-500 hover:bg-blue-500/20">Running</Badge>;
      case "Completed": return <Badge variant="secondary" className="bg-green-500/10 text-green-500 hover:bg-green-500/20">Completed</Badge>;
      case "Failed": return <Badge variant="destructive" className="bg-red-500/10 text-red-500 hover:bg-red-500/20">Failed</Badge>;
      case "Cancelled": return <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Dashboard</h1>
          <p className="text-muted-foreground mt-1">Live metrics and system overview.</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setAboutOpen(true)}>
          <Info className="mr-2 h-4 w-4" /> About this app
        </Button>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-5">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Scripts</CardTitle>
            <Terminal className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-16" /> : <div className="text-2xl font-bold">{stats?.totalScripts || 0}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Running Jobs</CardTitle>
            <Activity className="h-4 w-4 text-blue-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-16" /> : <div className="text-2xl font-bold">{stats?.runningJobs || 0}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Pending Jobs</CardTitle>
            <Clock className="h-4 w-4 text-amber-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-16" /> : <div className="text-2xl font-bold">{stats?.pendingJobs || 0}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Completed Today</CardTitle>
            <CheckCircle className="h-4 w-4 text-green-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-16" /> : <div className="text-2xl font-bold">{stats?.completedToday || 0}</div>}
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Failed Today</CardTitle>
            <XCircle className="h-4 w-4 text-red-500" />
          </CardHeader>
          <CardContent>
            {statsLoading ? <Skeleton className="h-8 w-16" /> : <div className="text-2xl font-bold">{stats?.failedToday || 0}</div>}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-7">
        <Card className="md:col-span-5">
          <CardHeader>
            <CardTitle>Recent Jobs</CardTitle>
          </CardHeader>
          <CardContent>
            {jobsLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Script</TableHead>
                    <TableHead>User</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Duration</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {recentJobs?.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={4} className="text-center text-muted-foreground py-4">No recent jobs found.</TableCell>
                    </TableRow>
                  ) : (
                    recentJobs?.map((job) => (
                      <TableRow key={job.id}>
                        <TableCell className="font-medium">{job.scriptName}</TableCell>
                        <TableCell>{job.submittedBy}</TableCell>
                        <TableCell>{getStatusBadge(job.status)}</TableCell>
                        <TableCell className="text-right">{job.durationSeconds ? `${job.durationSeconds}s` : '-'}</TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>
        <Card className="md:col-span-2">
          <CardHeader>
            <CardTitle>System Health</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {healthLoading ? (
              <div className="space-y-2">
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-full" />
              </div>
            ) : (
              <>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Runner Status</span>
                  <Badge variant={health?.runnerStatus === 'Online' ? 'default' : 'destructive'} className={health?.runnerStatus === 'Online' ? 'bg-green-500/10 text-green-500' : ''}>
                    {health?.runnerStatus || 'Offline'}
                  </Badge>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Last Check-in</span>
                  <span className="text-sm font-medium">{health?.lastRunnerCheckin ? new Date(health.lastRunnerCheckin).toLocaleTimeString() : 'Never'}</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-muted-foreground">Avg Runtime</span>
                  <span className="text-sm font-medium">{health?.averageRuntimeSeconds ? `${health.averageRuntimeSeconds.toFixed(1)}s` : '-'}</span>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <AboutDialog open={aboutOpen} onClose={() => setAboutOpen(false)} />
    </div>
  );
}
