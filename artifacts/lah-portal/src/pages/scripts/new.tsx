import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useCreateScript, getListScriptsQueryKey } from "@workspace/api-client-react";
import { useLocation } from "wouter";
import { useQueryClient } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ArrowLeft } from "lucide-react";

const scriptSchema = z.object({
  name: z.string().min(1, "Name is required"),
  description: z.string(),
  category: z.string().min(1, "Category is required"),
  scriptBody: z.string().min(1, "Script body is required"),
  tags: z.string()
});

const CATEGORIES = ["Active Directory", "Computers", "Printers", "Profiles", "Software", "Network", "Reporting"];

export default function NewScriptPage() {
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();
  const createScript = useCreateScript();

  const form = useForm<z.infer<typeof scriptSchema>>({
    resolver: zodResolver(scriptSchema),
    defaultValues: {
      name: "",
      description: "",
      category: "",
      scriptBody: "",
      tags: ""
    }
  });

  const onSubmit = (values: z.infer<typeof scriptSchema>) => {
    createScript.mutate({
      data: {
        name: values.name,
        description: values.description,
        category: values.category,
        scriptBody: values.scriptBody,
        tags: values.tags ? values.tags.split(",").map(t => t.trim()) : [],
        isActive: true
      }
    }, {
      onSuccess: (data) => {
        queryClient.invalidateQueries({ queryKey: getListScriptsQueryKey() });
        setLocation(`/scripts/${data.id}`);
      }
    });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex items-center gap-4">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/scripts")}>
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-3xl font-bold tracking-tight">New Script</h1>
          <p className="text-muted-foreground mt-1">Create a new PowerShell automation script.</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Script Details</CardTitle>
          <CardDescription>Basic information and configuration for the script.</CardDescription>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Name</FormLabel>
                      <FormControl>
                        <Input placeholder="e.g. Get-ADUser" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="category"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Category</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl>
                          <SelectTrigger>
                            <SelectValue placeholder="Select a category" />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {CATEGORIES.map(c => (
                            <SelectItem key={c} value={c}>{c}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="description"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Description</FormLabel>
                    <FormControl>
                      <Input placeholder="What does this script do?" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="tags"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Tags (comma separated)</FormLabel>
                    <FormControl>
                      <Input placeholder="ad, user, unlock" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="scriptBody"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>PowerShell Script</FormLabel>
                    <FormControl>
                      <Textarea 
                        placeholder="param($Username)&#10;Get-ADUser -Identity $Username" 
                        className="font-mono h-64 bg-zinc-950 text-zinc-50 dark:bg-zinc-950" 
                        {...field} 
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="flex justify-end gap-2">
                <Button variant="outline" type="button" onClick={() => setLocation("/scripts")}>Cancel</Button>
                <Button type="submit" disabled={createScript.isPending}>
                  {createScript.isPending ? "Creating..." : "Create Script"}
                </Button>
              </div>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
