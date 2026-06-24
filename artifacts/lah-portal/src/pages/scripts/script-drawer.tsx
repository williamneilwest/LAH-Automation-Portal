import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetDescription } from "@/components/ui/sheet";
import { useGetScript } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Play } from "lucide-react";
import { Skeleton } from "@/components/ui/skeleton";

interface ScriptDrawerProps {
  scriptId: string | null;
  onClose: () => void;
  onRun: (id: string) => void;
}

export function ScriptDrawer({ scriptId, onClose, onRun }: ScriptDrawerProps) {
  const { data: script, isLoading } = useGetScript(scriptId || "", {
    query: { enabled: !!scriptId } as any
  });

  return (
    <Sheet open={!!scriptId} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-[400px] sm:w-[540px] sm:max-w-[540px] overflow-y-auto">
        {isLoading ? (
          <div className="space-y-6 py-6">
            <Skeleton className="h-8 w-3/4" />
            <Skeleton className="h-4 w-full" />
            <Skeleton className="h-32 w-full" />
          </div>
        ) : script ? (
          <div className="space-y-6 py-6">
            <SheetHeader>
              <div className="flex items-start justify-between">
                <div>
                  <SheetTitle className="text-xl">{script.name}</SheetTitle>
                  <SheetDescription className="mt-2">{script.description}</SheetDescription>
                </div>
                <Badge variant="outline">{script.category}</Badge>
              </div>
            </SheetHeader>

            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-medium mb-2">Variables</h4>
                {script.variables?.length > 0 ? (
                  <ul className="space-y-2">
                    {script.variables.map(v => (
                      <li key={v.id} className="text-sm bg-muted px-3 py-2 rounded-md flex justify-between">
                        <span className="font-mono text-primary">${v.variableName}</span>
                        {v.required ? <Badge variant="secondary" className="text-xs">Required</Badge> : <span className="text-muted-foreground text-xs">Optional</span>}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted-foreground">No variables defined.</p>
                )}
              </div>

              <div>
                <h4 className="text-sm font-medium mb-2">Script Body</h4>
                <pre className="text-xs font-mono bg-zinc-950 text-zinc-50 p-4 rounded-md overflow-x-auto">
                  {script.scriptBody}
                </pre>
              </div>

              <div className="pt-4 border-t flex justify-end gap-2">
                <Button variant="outline" onClick={onClose}>Close</Button>
                <Button onClick={() => onRun(script.id)}>
                  <Play className="mr-2 h-4 w-4" /> Run Script
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}
