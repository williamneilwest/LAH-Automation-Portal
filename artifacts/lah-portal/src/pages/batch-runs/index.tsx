import { Link } from "wouter";
import { useListBatchRuns } from "@workspace/api-client-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Plus, RefreshCw } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { getListBatchRunsQueryKey } from "@workspace/api-client-react";

function statusBadge(status: string) {
  switch (status) {
    case "Pending": return <Badge className="bg-amber-500/10 text-amber-500 border-0">Pending</Badge>;
    case "Running": return <Badge className="bg-blue-500/10 text-blue-500 border-0">Running</Badge>;
    case "Completed": return <Badge className="bg-green-500/10 text-green-500 border-0">Completed</Badge>;
    case "Failed": return <Badge className="bg-red-500/10 text-red-500 border-0">Failed</Badge>;
    case "Cancelled": return <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge>;
    default: return <Badge variant="outline">{status}</Badge>;
  }
}

export default function BatchRunsPage() {
  const { data: runs, isLoading } = useListBatchRuns({});
  const qc = useQueryClient();

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Batch Runs</h1>
          <p className="text-muted-foreground mt-1">Run a script against multiple computers in sequence.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => qc.invalidateQueries({ queryKey: getListBatchRunsQueryKey() })}>
            <RefreshCw className="mr-2 h-4 w-4" /> Refresh
          </Button>
          <Button asChild>
            <Link href="/batch-runs/new"><Plus className="mr-2 h-4 w-4" /> New Batch Run</Link>
          </Button>
        </div>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Created</TableHead>
                <TableHead>Script</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead className="text-right">Failed</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading…</TableCell>
                </TableRow>
              ) : !runs?.length ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No batch runs yet. Create one above.</TableCell>
                </TableRow>
              ) : runs.map((run) => (
                <TableRow
                  key={run.id}
                  className="cursor-pointer hover:bg-muted/50"
                  onClick={() => window.location.assign(`${import.meta.env.BASE_URL}batch-runs/${run.id}`)}
                >
                  <TableCell className="text-sm text-muted-foreground whitespace-nowrap">
                    {new Date(run.createdAt).toLocaleString()}
                  </TableCell>
                  <TableCell className="font-medium">{run.scriptName}</TableCell>
                  <TableCell>{statusBadge(run.status)}</TableCell>
                  <TableCell>
                    <span className="text-sm">{run.completedTargets} / {run.totalTargets}</span>
                    <div className="w-32 h-1.5 bg-muted rounded-full mt-1">
                      <div
                        className="h-1.5 rounded-full bg-primary transition-all"
                        style={{ width: run.totalTargets > 0 ? `${Math.round((run.completedTargets / run.totalTargets) * 100)}%` : "0%" }}
                      />
                    </div>
                  </TableCell>
                  <TableCell className="text-right">
                    {run.failedTargets > 0
                      ? <span className="text-red-500 font-medium">{run.failedTargets}</span>
                      : <span className="text-muted-foreground">0</span>}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
