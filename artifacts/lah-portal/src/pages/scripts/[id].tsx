import { useState } from "react";
import { useParams, useLocation } from "wouter";
import { useGetScript, getGetScriptQueryKey, useUpdateScript, useCreateScriptVariable, useDeleteScriptVariable, getListScriptsQueryKey } from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ArrowLeft, Play, Save, Plus, Trash } from "lucide-react";
import { ScriptRunDialog } from "./script-run-dialog";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";

export default function ScriptDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [, setLocation] = useLocation();
  const { toast } = useToast();
  const queryClient = useQueryClient();

  const { data: script, isLoading } = useGetScript(id || "", {
    query: { enabled: !!id, queryKey: getGetScriptQueryKey(id || "") }
  });

  const updateScript = useUpdateScript();
  const createVar = useCreateScriptVariable();
  const deleteVar = useDeleteScriptVariable();

  const [runScriptId, setRunScriptId] = useState<string | null>(null);

  // Edit script form state
  const [scriptBody, setScriptBody] = useState("");
  const [isEditing, setIsEditing] = useState(false);

  // New variable form state
  const [newVarName, setNewVarName] = useState("");
  const [newVarDefault, setNewVarDefault] = useState("");
  const [newVarRequired, setNewVarRequired] = useState(true);

  // Sync script body when entering edit mode
  const startEditing = () => {
    if (script) setScriptBody(script.scriptBody);
    setIsEditing(true);
  };

  const handleSaveBody = () => {
    if (!id || !script) return;
    updateScript.mutate({
      id,
      data: { scriptBody }
    }, {
      onSuccess: () => {
        toast({ title: "Script Updated", description: "The script body was updated successfully." });
        queryClient.invalidateQueries({ queryKey: getGetScriptQueryKey(id) });
        queryClient.invalidateQueries({ queryKey: getListScriptsQueryKey() });
        setIsEditing(false);
      }
    });
  };

  const handleAddVariable = () => {
    if (!id || !newVarName) return;
    createVar.mutate({
      id,
      data: {
        variableName: newVarName,
        defaultValue: newVarDefault || null,
        required: newVarRequired
      }
    }, {
      onSuccess: () => {
        toast({ title: "Variable Added" });
        queryClient.invalidateQueries({ queryKey: getGetScriptQueryKey(id) });
        setNewVarName("");
        setNewVarDefault("");
        setNewVarRequired(true);
      }
    });
  };

  const handleDeleteVariable = (varId: string) => {
    if (!id) return;
    deleteVar.mutate({ variableId: varId }, {
      onSuccess: () => {
        toast({ title: "Variable Removed" });
        queryClient.invalidateQueries({ queryKey: getGetScriptQueryKey(id) });
      }
    });
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-10 w-48" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }

  if (!script) {
    return <div>Script not found.</div>;
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-4">
          <Button variant="ghost" size="icon" onClick={() => setLocation("/scripts")}>
            <ArrowLeft className="h-4 w-4" />
          </Button>
          <div>
            <h1 className="text-3xl font-bold tracking-tight">{script.name}</h1>
            <p className="text-muted-foreground mt-1">{script.description}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge variant="outline">{script.category}</Badge>
          <Button onClick={() => setRunScriptId(script.id)}>
            <Play className="mr-2 h-4 w-4" /> Run
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card className="md:col-span-2">
          <CardHeader className="flex flex-row items-center justify-between">
            <div>
              <CardTitle>Script Body</CardTitle>
              <CardDescription>PowerShell code to be executed</CardDescription>
            </div>
            {isEditing ? (
              <div className="flex gap-2">
                <Button variant="ghost" onClick={() => setIsEditing(false)}>Cancel</Button>
                <Button onClick={handleSaveBody} disabled={updateScript.isPending}>
                  <Save className="mr-2 h-4 w-4" /> Save
                </Button>
              </div>
            ) : (
              <Button variant="outline" onClick={startEditing}>Edit Code</Button>
            )}
          </CardHeader>
          <CardContent>
            {isEditing ? (
              <Textarea 
                className="font-mono min-h-[400px] bg-zinc-950 text-zinc-50 dark:bg-zinc-950 p-4" 
                value={scriptBody}
                onChange={(e) => setScriptBody(e.target.value)}
              />
            ) : (
              <pre className="font-mono text-sm min-h-[400px] bg-zinc-950 text-zinc-50 p-4 rounded-md overflow-auto">
                {script.scriptBody}
              </pre>
            )}
          </CardContent>
        </Card>

        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Variables</CardTitle>
              <CardDescription>Parameters passed to the script</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {script.variables?.length > 0 ? (
                <div className="space-y-3">
                  {script.variables.map(v => (
                    <div key={v.id} className="flex items-center justify-between bg-muted p-3 rounded-md border border-border">
                      <div>
                        <div className="font-mono text-sm text-primary font-medium">${v.variableName}</div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {v.required ? 'Required' : `Optional (Default: ${v.defaultValue || 'none'})`}
                        </div>
                      </div>
                      <Button variant="ghost" size="icon" className="h-8 w-8 text-muted-foreground hover:text-red-500" onClick={() => handleDeleteVariable(v.id)}>
                        <Trash className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="text-sm text-muted-foreground py-4 text-center border border-dashed rounded-md">
                  No variables defined
                </div>
              )}

              <div className="pt-4 border-t mt-4 space-y-3">
                <h4 className="text-sm font-medium">Add Variable</h4>
                <div className="grid gap-3">
                  <div className="space-y-1">
                    <Label className="text-xs">Name</Label>
                    <Input size={sm as any} className="h-8 text-sm" placeholder="Username" value={newVarName} onChange={e => setNewVarName(e.target.value)} />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">Default Value (Optional)</Label>
                    <Input size={sm as any} className="h-8 text-sm" placeholder="jdoe" value={newVarDefault} onChange={e => setNewVarDefault(e.target.value)} />
                  </div>
                  <div className="flex items-center space-x-2">
                    <Checkbox id="required" checked={newVarRequired} onCheckedChange={(c) => setNewVarRequired(c as boolean)} />
                    <Label htmlFor="required" className="text-sm font-normal">Required field</Label>
                  </div>
                  <Button variant="secondary" size="sm" className="w-full mt-2" onClick={handleAddVariable} disabled={!newVarName || createVar.isPending}>
                    <Plus className="mr-2 h-4 w-4" /> Add
                  </Button>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Metadata</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Status</dt>
                  <dd className="mt-1">
                    {script.isActive ? <Badge variant="secondary" className="bg-green-500/10 text-green-500">Active</Badge> : <Badge variant="outline">Disabled</Badge>}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Category</dt>
                  <dd className="mt-1 font-medium">{script.category}</dd>
                </div>
                {script.tags?.length > 0 && (
                  <div>
                    <dt className="text-muted-foreground">Tags</dt>
                    <dd className="mt-1 flex gap-1 flex-wrap">
                      {script.tags.map(t => <Badge key={t} variant="secondary" className="text-xs">{t}</Badge>)}
                    </dd>
                  </div>
                )}
                <div>
                  <dt className="text-muted-foreground">Usage Count</dt>
                  <dd className="mt-1 font-medium">{script.usageCount || 0} executions</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Last Updated</dt>
                  <dd className="mt-1 font-medium">{new Date(script.updatedAt).toLocaleString()}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      <ScriptRunDialog
        scriptId={runScriptId}
        onClose={() => setRunScriptId(null)}
      />
    </div>
  );
}
