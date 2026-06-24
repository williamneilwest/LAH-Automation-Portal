import { useState } from "react";
import { useLocation } from "wouter";
import { useListScripts, useListScriptVariables, useCreateBatchRun } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft, Play } from "lucide-react";
import { Link } from "wouter";
import { useToast } from "@/hooks/use-toast";

function parsePreview(raw: string): string[] {
  const seen = new Set<string>();
  const result: string[] = [];
  for (const line of raw.split("\n")) {
    const name = line.trim().toUpperCase();
    if (!name) continue;
    if (seen.has(name)) continue;
    seen.add(name);
    result.push(name);
  }
  return result;
}

export default function NewBatchRunPage() {
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const createBatchRun = useCreateBatchRun();

  const [scriptId, setScriptId] = useState<string>("");
  const [computerNamesRaw, setComputerNamesRaw] = useState("");
  const [stopOnFailure, setStopOnFailure] = useState(false);
  const [delaySeconds, setDelaySeconds] = useState(0);
  const [varValues, setVarValues] = useState<Record<string, string>>({});

  const { data: scripts } = useListScripts({ isActive: true });
  const { data: variables } = useListScriptVariables(scriptId || "_", { query: { enabled: !!scriptId } as any });

  const preview = parsePreview(computerNamesRaw);

  const handleScriptChange = (id: string) => {
    setScriptId(id);
    setVarValues({});
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!scriptId) { toast({ title: "Select a script", variant: "destructive" }); return; }
    if (preview.length === 0) { toast({ title: "Enter at least one computer name", variant: "destructive" }); return; }

    const variableParams = (variables ?? []).map((v) => ({
      parameterName: v.variableName,
      parameterValue: varValues[v.variableName] ?? v.defaultValue ?? "",
    }));

    createBatchRun.mutate(
      {
        data: {
          scriptId,
          computerNamesRaw,
          variables: variableParams,
          stopOnFailure,
          delaySeconds,
          createdBy: "technician",
        },
      },
      {
        onSuccess: (data) => {
          toast({ title: "Batch run created", description: `${preview.length} targets queued.` });
          navigate(`/batch-runs/${data.id}`);
        },
        onError: (err) => {
          toast({ title: "Failed to create batch run", description: String(err), variant: "destructive" });
        },
      }
    );
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" asChild>
          <Link href="/batch-runs"><ArrowLeft className="h-4 w-4" /></Link>
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Batch Run</h1>
          <p className="text-muted-foreground mt-1">Run a script against multiple computers in sequence.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <CardHeader>
            <CardTitle>Script</CardTitle>
            <CardDescription>Select the script to run on each computer.</CardDescription>
          </CardHeader>
          <CardContent>
            <Select value={scriptId} onValueChange={handleScriptChange}>
              <SelectTrigger>
                <SelectValue placeholder="Choose a script…" />
              </SelectTrigger>
              <SelectContent>
                {(scripts ?? []).map((s) => (
                  <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>Target Computers</CardTitle>
            <CardDescription>One computer name per line. Names are trimmed, uppercased, and deduplicated automatically.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            <Textarea
              rows={8}
              placeholder={"LAHD00001\nLAHD00002\nLAHD00003"}
              value={computerNamesRaw}
              onChange={(e) => setComputerNamesRaw(e.target.value)}
              className="font-mono text-sm"
            />
            {preview.length > 0 && (
              <p className="text-sm text-muted-foreground">
                <span className="font-medium text-foreground">{preview.length}</span> unique target{preview.length !== 1 ? "s" : ""}: {preview.slice(0, 5).join(", ")}{preview.length > 5 ? ` +${preview.length - 5} more` : ""}
              </p>
            )}
          </CardContent>
        </Card>

        {variables && variables.length > 0 && (
          <Card>
            <CardHeader>
              <CardTitle>Script Variables</CardTitle>
              <CardDescription>These values will be passed to every target. ComputerName is injected automatically.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {variables.map((v) => (
                <div key={v.id} className="space-y-1.5">
                  <Label>
                    {v.variableName}
                    {v.required && <span className="text-destructive ml-1">*</span>}
                  </Label>
                  <Input
                    value={varValues[v.variableName] ?? v.defaultValue ?? ""}
                    onChange={(e) => setVarValues((prev: Record<string, string>) => ({ ...prev, [v.variableName]: e.target.value }))}
                    placeholder={v.defaultValue ?? ""}
                  />
                </div>
              ))}
            </CardContent>
          </Card>
        )}

        <Card>
          <CardHeader>
            <CardTitle>Options</CardTitle>
          </CardHeader>
          <CardContent className="space-y-5">
            <div className="flex items-center justify-between">
              <div>
                <Label className="text-sm font-medium">Stop on first failure</Label>
                <p className="text-sm text-muted-foreground">Skip remaining targets if any target fails.</p>
              </div>
              <Switch checked={stopOnFailure} onCheckedChange={setStopOnFailure} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="delay">Delay between targets (seconds)</Label>
              <Input
                id="delay"
                type="number"
                min={0}
                value={delaySeconds}
                onChange={(e) => setDelaySeconds(Number(e.target.value))}
                className="w-32"
              />
            </div>
          </CardContent>
        </Card>

        <div className="flex justify-end gap-3">
          <Button variant="outline" asChild>
            <Link href="/batch-runs">Cancel</Link>
          </Button>
          <Button type="submit" disabled={createBatchRun.isPending || !scriptId || preview.length === 0}>
            <Play className="mr-2 h-4 w-4" />
            {createBatchRun.isPending ? "Creating…" : `Create Batch Run (${preview.length} targets)`}
          </Button>
        </div>
      </form>
    </div>
  );
}
