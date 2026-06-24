import { useState } from "react";
import { useParams, Link } from "wouter";
import { useGetBatchRun, useCancelBatchRun, getGetBatchRunQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ArrowLeft, RefreshCw, StopCircle, Download, Copy, ChevronRight } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

function statusBadge(status: string) {
  switch (status) {
    case "Pending":   return <Badge className="bg-amber-500/10 text-amber-500 border-0">Pending</Badge>;
    case "Running":   return <Badge className="bg-blue-500/10 text-blue-500 border-0">Running</Badge>;
    case "Completed": return <Badge className="bg-green-500/10 text-green-500 border-0">Completed</Badge>;
    case "Failed":    return <Badge className="bg-red-500/10 text-red-500 border-0">Failed</Badge>;
    case "Skipped":   return <Badge variant="outline" className="text-muted-foreground">Skipped</Badge>;
    case "Cancelled": return <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge>;
    default:          return <Badge variant="outline">{status}</Badge>;
  }
}

type Target = {
  id: string;
  computerName: string;
  status: string;
  output?: string | null;
  error?: string | null;
  startedAt?: string | null;
  finishedAt?: string | null;
};

function exportCsv(batchId: string, scriptName: string, targets: Target[]) {
  const escape = (v: string | null | undefined) => {
    const s = v ?? "";
    return s.includes(",") || s.includes('"') || s.includes("\n")
      ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const header = "batch_id,computer_name,status,output,error,started_at,finished_at";
  const rows = targets.map((t) =>
    [escape(batchId), escape(t.computerName), escape(t.status), escape(t.output), escape(t.error),
     escape(t.startedAt ?? null), escape(t.finishedAt ?? null)].join(",")
  );
  const blob = new Blob([[header, ...rows].join("\n")], { type: "text/csv" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `batch-${batchId.slice(0, 8)}.csv`; a.click();
}

function exportTxt(batchId: string, scriptName: string, targets: Target[]) {
  const lines = [`Batch Run: ${batchId}`, `Script: ${scriptName}`, ""];
  for (const t of targets) {
    lines.push(`=== COMPUTER: ${t.computerName} ===`);
    lines.push(`STATUS: ${t.status}`);
    if (t.startedAt) lines.push(`STARTED: ${new Date(t.startedAt).toISOString()}`);
    if (t.finishedAt) lines.push(`FINISHED: ${new Date(t.finishedAt).toISOString()}`);
    if (t.output) { lines.push("OUTPUT:"); lines.push(t.output); }
    if (t.error)  { lines.push("ERROR:");  lines.push(t.error); }
    lines.push("");
  }
  const blob = new Blob([lines.join("\n")], { type: "text/plain" });
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob);
  a.download = `batch-${batchId.slice(0, 8)}.txt`; a.click();
}

export default function BatchRunDetailPage() {
  const { id } = useParams<{ id: string }>();
  const qc = useQueryClient();
  const { toast } = useToast();
  const { data: run, isLoading } = useGetBatchRun(id);
  const cancelBatchRun = useCancelBatchRun();
  const [expandedTarget, setExpandedTarget] = useState<Target | null>(null);

  const handleCancel = () => {
    cancelBatchRun.mutate({ id }, {
      onSuccess: () => {
        toast({ title: "Batch run cancelled" });
        qc.invalidateQueries({ queryKey: getGetBatchRunQueryKey(id) });
      },
      onError: (e) => toast({ title: "Could not cancel", description: String(e), variant: "destructive" }),
    });
  };

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    toast({ title: "Copied to clipboard" });
  };

  if (isLoading) return <div className="text-muted-foreground py-8">Loading…</div>;
  if (!run) return <div className="text-destructive py-8">Batch run not found.</div>;

  const targets: Target[] = run.targets ?? [];
  const pct = run.totalTargets > 0
    ? Math.round((run.completedTargets / run.totalTargets) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/batch-runs"><ArrowLeft className="h-4 w-4" /></Link>
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">Batch Run</h1>
            <p className="text-muted-foreground font-mono text-sm mt-0.5">{run.id}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => qc.invalidateQueries({ queryKey: getGetBatchRunQueryKey(id) })}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          {(run.status === "Pending" || run.status === "Running") && (
            <Button variant="destructive" size="sm" onClick={handleCancel} disabled={cancelBatchRun.isPending}>
              <StopCircle className="mr-2 h-4 w-4" /> Cancel
            </Button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: "Script", value: run.scriptName },
          { label: "Status", value: statusBadge(run.status) },
          { label: "Progress", value: `${run.completedTargets} / ${run.totalTargets} (${pct}%)` },
          { label: "Failed", value: run.failedTargets > 0
              ? <span className="text-red-500 font-semibold">{run.failedTargets}</span>
              : "0" },
        ].map((c) => (
          <Card key={c.label}>
            <CardContent className="pt-4 pb-3">
              <p className="text-xs text-muted-foreground uppercase tracking-wide mb-1">{c.label}</p>
              <div className="font-semibold text-sm">{c.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
        <div className="h-2 bg-primary rounded-full transition-all" style={{ width: `${pct}%` }} />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between pb-3">
          <CardTitle className="text-base">Targets ({targets.length})</CardTitle>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={() => exportCsv(run.id, run.scriptName, targets)}>
              <Download className="mr-1.5 h-4 w-4" /> CSV
            </Button>
            <Button variant="outline" size="sm" onClick={() => exportTxt(run.id, run.scriptName, targets)}>
              <Download className="mr-1.5 h-4 w-4" /> TXT
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Computer</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Started</TableHead>
                <TableHead>Finished</TableHead>
                <TableHead>Output Preview</TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {targets.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No targets.</TableCell>
                </TableRow>
              ) : targets.map((t) => (
                <TableRow key={t.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setExpandedTarget(t)}>
                  <TableCell className="font-mono text-sm font-medium">{t.computerName}</TableCell>
                  <TableCell>{statusBadge(t.status)}</TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {t.startedAt ? new Date(t.startedAt).toLocaleTimeString() : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground">
                    {t.finishedAt ? new Date(t.finishedAt).toLocaleTimeString() : "—"}
                  </TableCell>
                  <TableCell className="text-sm text-muted-foreground max-w-xs truncate font-mono">
                    {(t.output || t.error)
                      ? (t.output ?? t.error ?? "").slice(0, 80)
                      : <span className="italic">No output</span>}
                  </TableCell>
                  <TableCell>
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <Dialog open={!!expandedTarget} onOpenChange={(open) => { if (!open) setExpandedTarget(null); }}>
        <DialogContent className="max-w-2xl max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle className="font-mono">{expandedTarget?.computerName}</DialogTitle>
          </DialogHeader>
          {expandedTarget && (
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                {statusBadge(expandedTarget.status)}
                {expandedTarget.startedAt && (
                  <span className="text-sm text-muted-foreground">
                    {new Date(expandedTarget.startedAt).toLocaleString()}
                    {expandedTarget.finishedAt && ` → ${new Date(expandedTarget.finishedAt).toLocaleString()}`}
                  </span>
                )}
              </div>
              {expandedTarget.output && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium">Output</p>
                    <Button variant="ghost" size="sm" onClick={() => handleCopy(expandedTarget.output!)}>
                      <Copy className="h-3.5 w-3.5 mr-1" /> Copy
                    </Button>
                  </div>
                  <pre className="text-xs bg-muted rounded-md p-3 overflow-x-auto whitespace-pre-wrap font-mono max-h-64 overflow-y-auto">
                    {expandedTarget.output}
                  </pre>
                </div>
              )}
              {expandedTarget.error && (
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <p className="text-sm font-medium text-destructive">Error</p>
                    <Button variant="ghost" size="sm" onClick={() => handleCopy(expandedTarget.error!)}>
                      <Copy className="h-3.5 w-3.5 mr-1" /> Copy
                    </Button>
                  </div>
                  <pre className="text-xs bg-destructive/10 text-destructive rounded-md p-3 overflow-x-auto whitespace-pre-wrap font-mono max-h-64 overflow-y-auto">
                    {expandedTarget.error}
                  </pre>
                </div>
              )}
              {!expandedTarget.output && !expandedTarget.error && (
                <p className="text-sm text-muted-foreground italic">No output recorded yet.</p>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
