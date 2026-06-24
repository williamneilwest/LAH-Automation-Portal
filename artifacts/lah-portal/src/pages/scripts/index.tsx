import { useState } from "react";
import { useListScripts, useDeleteScript, useCloneScript, getListScriptsQueryKey } from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Plus, Search, MoreHorizontal, Edit, Copy, Trash, Play } from "lucide-react";
import { Link, useLocation } from "wouter";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { useQueryClient } from "@tanstack/react-query";
import { ScriptDrawer } from "./script-drawer";
import { ScriptRunDialog } from "./script-run-dialog";

export default function ScriptsPage() {
  const [search, setSearch] = useState("");
  const { data: scripts, isLoading } = useListScripts({ search });
  const [selectedScriptId, setSelectedScriptId] = useState<string | null>(null);
  const [runScriptId, setRunScriptId] = useState<string | null>(null);
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const deleteScript = useDeleteScript();
  const cloneScript = useCloneScript();

  const handleDelete = (id: string) => {
    if (confirm("Are you sure you want to disable this script?")) {
      deleteScript.mutate({ id }, {
        onSuccess: () => queryClient.invalidateQueries({ queryKey: getListScriptsQueryKey() })
      });
    }
  };

  const handleClone = (id: string) => {
    cloneScript.mutate({ id }, {
      onSuccess: (data) => setLocation(`/scripts/${data.id}`)
    });
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold tracking-tight">Script Library</h1>
          <p className="text-muted-foreground mt-1">Manage and execute automation scripts.</p>
        </div>
        <Button asChild>
          <Link href="/scripts/new">
            <Plus className="mr-2 h-4 w-4" /> New Script
          </Link>
        </Button>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center gap-4">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
              <Input
                placeholder="Search scripts..."
                className="pl-9"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Usage</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">Loading scripts...</TableCell>
                </TableRow>
              ) : scripts?.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={5} className="text-center py-8 text-muted-foreground">No scripts found.</TableCell>
                </TableRow>
              ) : (
                scripts?.map((script) => (
                  <TableRow key={script.id} className="cursor-pointer hover:bg-muted/50" onClick={() => setSelectedScriptId(script.id)}>
                    <TableCell className="font-medium">
                      <div>{script.name}</div>
                      <div className="text-xs text-muted-foreground line-clamp-1 mt-0.5">{script.description}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant="outline">{script.category}</Badge>
                    </TableCell>
                    <TableCell>
                      {script.isActive ? (
                        <Badge variant="secondary" className="bg-green-500/10 text-green-500">Active</Badge>
                      ) : (
                        <Badge variant="outline" className="text-muted-foreground">Disabled</Badge>
                      )}
                    </TableCell>
                    <TableCell className="text-right">{script.usageCount || 0}</TableCell>
                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        <Button variant="ghost" size="icon" onClick={() => setRunScriptId(script.id)}>
                          <Play className="h-4 w-4" />
                        </Button>
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button variant="ghost" size="icon">
                              <MoreHorizontal className="h-4 w-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem onClick={() => setLocation(`/scripts/${script.id}`)}>
                              <Edit className="mr-2 h-4 w-4" /> Edit
                            </DropdownMenuItem>
                            <DropdownMenuItem onClick={() => handleClone(script.id)}>
                              <Copy className="mr-2 h-4 w-4" /> Clone
                            </DropdownMenuItem>
                            <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(script.id)}>
                              <Trash className="mr-2 h-4 w-4" /> Disable
                            </DropdownMenuItem>
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      <ScriptDrawer 
        scriptId={selectedScriptId} 
        onClose={() => setSelectedScriptId(null)} 
        onRun={(id) => { setSelectedScriptId(null); setRunScriptId(id); }}
      />
      <ScriptRunDialog
        scriptId={runScriptId}
        onClose={() => setRunScriptId(null)}
      />
    </div>
  );
}
