import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { useGetScript, useSubmitJob, getListJobsQueryKey } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { useLocation } from "wouter";

export function ScriptRunDialog({ scriptId, onClose }: { scriptId: string | null, onClose: () => void }) {
  const { data: script } = useGetScript(scriptId || "", { query: { enabled: !!scriptId } as any });
  const submitJob = useSubmitJob();
  const [params, setParams] = useState<Record<string, string>>({});
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const handleRun = () => {
    if (!scriptId) return;

    // Map params to JobParameterInput array
    const parameters = Object.entries(params).map(([key, value]) => ({
      parameterName: key,
      parameterValue: value
    }));

    submitJob.mutate({
      data: {
        scriptId,
        submittedBy: "technician",
        parameters
      }
    }, {
      onSuccess: () => {
        toast({ title: "Job Submitted", description: `Successfully started ${script?.name}` });
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
        onClose();
        setLocation("/jobs");
      }
    });
  };

  return (
    <Dialog open={!!scriptId} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Run {script?.name}</DialogTitle>
          <DialogDescription>Provide values for the required variables to execute this script.</DialogDescription>
        </DialogHeader>
        
        <div className="space-y-4 py-4">
          {script?.variables?.map(v => (
            <div key={v.id} className="space-y-2">
              <Label>{v.variableName} {v.required && <span className="text-red-500">*</span>}</Label>
              <Input 
                value={params[v.variableName] || v.defaultValue || ""}
                onChange={(e) => setParams({ ...params, [v.variableName]: e.target.value })}
                required={v.required}
              />
            </div>
          ))}
          {script?.variables?.length === 0 && (
            <p className="text-sm text-muted-foreground">This script requires no parameters.</p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>Cancel</Button>
          <Button onClick={handleRun} disabled={submitJob.isPending}>
            {submitJob.isPending ? "Starting..." : "Submit Job"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
