import { useState } from "react";
import { useListJobs } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Eye, Download } from "lucide-react";
import { JobDrawer } from "./job-drawer";

export default function HistoryPage() {
  const { data: jobs, isLoading } = useListJobs({});
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case "Pending": return <Badge variant="secondary" className="bg-amber-500/10 text-amber-500">Pending</Badge>;
      case "Running": return <Badge variant="secondary" className="bg-blue-500/10 text-blue-500">Running</Badge>;
      case "Completed": return <Badge variant="secondary" className="bg-green-500/10 text-green-500">Completed</Badge>;
      case "Failed": return <Badge variant="destructive" className="bg-red-500/10 text-red-500">Failed</Badge>;
      case "Cancelled": return <Badge variant="outline" className="text-muted-foreground">Cancelled</Badge>;
      default: return <Badge variant="outline">{status}</Badge>;
    }
  };

  const exportCSV = () => {
    if (!jobs) return;
    const headers = ["ID", "Script", "Submitted By", "Status", "Start Time", "Duration (s)"];
    const rows = jobs.map(j => [
      j.id,
      j.scriptName,
      j.submittedBy,
      j.status,
      j.startedAt ? new Date(j.startedAt).toLocaleString() : "",
      j.durationSeconds || ""
    ]);
    const csvContent = [headers, ...rows].map(e => e.join(",")).join("\n");
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.setAttribute("href", url);
    link.setAttribute("download", "job-history.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Job History</h1>
          <p className="text-muted-foreground mt-1">Review past job executions and their outputs.</p>
        </div>
        <Button variant="outline" onClick={exportCSV} disabled={!jobs || jobs.length === 0}>
          <Download className="mr-2 h-4 w-4" /> Export CSV
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Time</TableHead>
                <TableHead>Script</TableHead>
                <TableHead>User</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Runtime</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading history...</TableCell>
                </TableRow>
              ) : jobs?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No history found.</TableCell>
                </TableRow>
              ) : (
                jobs?.map((job) => (
                  <TableRow key={job.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedJobId(job.id)}>
                    <TableCell>{job.submittedAt ? new Date(job.submittedAt).toLocaleString() : '-'}</TableCell>
                    <TableCell className="font-medium">{job.scriptName}</TableCell>
                    <TableCell>{job.submittedBy}</TableCell>
                    <TableCell>{getStatusBadge(job.status)}</TableCell>
                    <TableCell className="text-right">{job.durationSeconds ? `${job.durationSeconds}s` : '-'}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <Button variant="ghost" size="icon" onClick={() => setSelectedJobId(job.id)}>
                        <Eye className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <JobDrawer 
        jobId={selectedJobId} 
        onClose={() => setSelectedJobId(null)} 
      />
    </div>
  );
}
