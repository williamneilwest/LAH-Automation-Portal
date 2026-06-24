import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useGetJob, useGetJobResults } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Terminal, AlertCircle } from "lucide-react";

export function JobDrawer({ jobId, onClose }: { jobId: string | null, onClose: () => void }) {
  const { data: job, isLoading } = useGetJob(jobId || "", { query: { enabled: !!jobId, refetchInterval: 5000 } as any });
  
  return (
    <Sheet open={!!jobId} onOpenChange={(o) => !o && onClose()}>
      <SheetContent className="w-[600px] sm:max-w-[600px] overflow-y-auto">
        {isLoading ? (
          <div className="space-y-6 py-6">
            <Skeleton className="h-8 w-1/2" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : job ? (
          <div className="space-y-6 py-6">
            <SheetHeader>
              <div className="flex justify-between items-start">
                <div>
                  <SheetTitle>{job.scriptName}</SheetTitle>
                  <SheetDescription>Job ID: {job.id}</SheetDescription>
                </div>
                <Badge variant={job.status === 'Completed' ? 'default' : job.status === 'Failed' ? 'destructive' : 'secondary'}>
                  {job.status}
                </Badge>
              </div>
            </SheetHeader>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground block">Submitted By</span>
                <span className="font-medium">{job.submittedBy}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Started At</span>
                <span className="font-medium">{job.startedAt ? new Date(job.startedAt).toLocaleString() : '-'}</span>
              </div>
              <div>
                <span className="text-muted-foreground block">Duration</span>
                <span className="font-medium">{job.durationSeconds ? `${job.durationSeconds}s` : '-'}</span>
              </div>
            </div>

            {job.parameters?.length > 0 && (
              <div>
                <h4 className="text-sm font-medium mb-2">Parameters</h4>
                <div className="bg-muted p-3 rounded-md space-y-1 text-sm font-mono">
                  {job.parameters.map(p => (
                    <div key={p.id}>
                      <span className="text-primary">${p.parameterName}:</span> {p.parameterValue}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {job.result && (
              <div className="space-y-4">
                {job.result.output && (
                  <div>
                    <h4 className="text-sm font-medium flex items-center mb-2">
                      <Terminal className="h-4 w-4 mr-2" /> Standard Output
                    </h4>
                    <pre className="text-xs font-mono bg-zinc-950 text-zinc-50 p-4 rounded-md overflow-x-auto whitespace-pre-wrap">
                      {job.result.output}
                    </pre>
                  </div>
                )}
                {job.result.errorOutput && (
                  <div>
                    <h4 className="text-sm font-medium flex items-center mb-2 text-red-500">
                      <AlertCircle className="h-4 w-4 mr-2" /> Error Output
                    </h4>
                    <pre className="text-xs font-mono bg-red-950/50 text-red-400 p-4 rounded-md overflow-x-auto whitespace-pre-wrap border border-red-900/50">
                      {job.result.errorOutput}
                    </pre>
                  </div>
                )}
                <div className="text-sm">
                  <span className="text-muted-foreground">Exit Code: </span>
                  <span className={job.result.exitCode === 0 ? "text-green-500 font-mono" : "text-red-500 font-mono"}>
                    {job.result.exitCode}
                  </span>
                </div>
              </div>
            )}
            
            {(!job.result && (job.status === 'Pending' || job.status === 'Running')) && (
              <div className="flex items-center justify-center p-8 bg-muted rounded-md text-sm text-muted-foreground">
                <Terminal className="mr-2 h-4 w-4 animate-pulse" />
                Waiting for script output...
              </div>
            )}
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
