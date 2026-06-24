import { useState } from "react";
import { useListScripts, useSubmitJob, getListJobsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription, CardFooter } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

export default function AdToolsPage() {
  const { data: scripts } = useListScripts({});
  const submitJob = useSubmitJob();
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const [username, setUsername] = useState("");
  const [computerName, setComputerName] = useState("");
  
  // Find specific AD scripts (mock matching based on name)
  const getUserScript = scripts?.find(s => s.name.toLowerCase().includes("get-aduser"));
  const getComputerScript = scripts?.find(s => s.name.toLowerCase().includes("get-adcomputer"));

  const handleRun = (scriptId: string | undefined, paramName: string, paramValue: string) => {
    if (!scriptId || !paramValue) return;

    submitJob.mutate({
      data: {
        scriptId,
        submittedBy: "technician",
        parameters: [{ parameterName: paramName, parameterValue: paramValue }]
      }
    }, {
      onSuccess: () => {
        toast({ title: "Job Submitted", description: "AD Query started" });
        queryClient.invalidateQueries({ queryKey: getListJobsQueryKey() });
        setUsername("");
        setComputerName("");
      }
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight">AD Tools</h1>
        <p className="text-muted-foreground mt-1">Quick operational shortcuts for Active Directory.</p>
      </div>

      <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
        <Card>
          <CardHeader>
            <CardTitle>Get User Info</CardTitle>
            <CardDescription>Retrieve details for an Active Directory user account.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label>Username</Label>
              <Input 
                placeholder="e.g. jdoe" 
                value={username} 
                onChange={e => setUsername(e.target.value)} 
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button 
              className="w-full" 
              disabled={!username || !getUserScript || submitJob.isPending}
              onClick={() => handleRun(getUserScript?.id, "Username", username)}
            >
              Run Query
            </Button>
          </CardFooter>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Get Computer Info</CardTitle>
            <CardDescription>Retrieve details for a domain-joined computer.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <Label>Computer Name</Label>
              <Input 
                placeholder="e.g. WS-IT-001" 
                value={computerName} 
                onChange={e => setComputerName(e.target.value)} 
              />
            </div>
          </CardContent>
          <CardFooter>
            <Button 
              className="w-full" 
              disabled={!computerName || !getComputerScript || submitJob.isPending}
              onClick={() => handleRun(getComputerScript?.id, "ComputerName", computerName)}
            >
              Run Query
            </Button>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}
