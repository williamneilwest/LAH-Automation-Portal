import { useState } from "react";
import { useListJobs, getListJobsQueryKey, useCancelJob } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { RefreshCw, StopCircle, Eye } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { JobDrawer } from "./job-drawer";

export default function JobsPage() {
  const { data: jobs, isLoading } = useListJobs({});
  const queryClient = useQueryClient();
  const cancelJob = useCancelJob();
  const [selectedJobId, setSelectedJobId] = useState<string | null>(null);

  const handleRefresh = () => {
    queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
  };

  const handleCancel = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    cancelJob.mutate({ id }, {
      onSuccess: () => handleRefresh()
    });
  };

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

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Active Jobs</h1>
          <p className="text-muted-foreground mt-1">Monitor running and pending automation tasks.</p>
        </div>
        <Button variant="outline" onClick={handleRefresh}>
          <RefreshCw className="mr-2 h-4 w-4" /> Refresh
        </Button>
      </div>

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Script</TableHead>
                <TableHead>Submitted By</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Start Time</TableHead>
                <TableHead className="text-right">Duration</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">Loading jobs...</TableCell>
                </TableRow>
              ) : jobs?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-8 text-muted-foreground">No jobs found.</TableCell>
                </TableRow>
              ) : (
                jobs?.map((job) => (
                  <TableRow key={job.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedJobId(job.id)}>
                    <TableCell className="font-medium">{job.scriptName}</TableCell>
                    <TableCell>{job.submittedBy}</TableCell>
                    <TableCell>{getStatusBadge(job.status)}</TableCell>
                    <TableCell>{job.startedAt ? new Date(job.startedAt).toLocaleString() : '-'}</TableCell>
                    <TableCell className="text-right">{job.durationSeconds ? `${job.durationSeconds}s` : '-'}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => setSelectedJobId(job.id)}>
                          <Eye className="h-4 w-4" />
                        </Button>
                        {(job.status === "Pending" || job.status === "Running") && (
                          <Button variant="ghost" size="icon" className="text-red-500" onClick={(e) => handleCancel(job.id, e)}>
                            <StopCircle className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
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
