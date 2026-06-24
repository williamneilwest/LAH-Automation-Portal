import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Layout } from "@/components/layout";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import ScriptsPage from "@/pages/scripts/index";
import NewScriptPage from "@/pages/scripts/new";
import ScriptDetailPage from "@/pages/scripts/[id]";
import JobsPage from "@/pages/jobs";
import AdToolsPage from "@/pages/ad-tools";
import HistoryPage from "@/pages/history";
import SettingsPage from "@/pages/settings";
import BatchRunsPage from "@/pages/batch-runs/index";
import NewBatchRunPage from "@/pages/batch-runs/new";
import BatchRunDetailPage from "@/pages/batch-runs/[id]";

const queryClient = new QueryClient();

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/scripts" component={ScriptsPage} />
        <Route path="/scripts/new" component={NewScriptPage} />
        <Route path="/scripts/:id" component={ScriptDetailPage} />
        <Route path="/ad-tools" component={AdToolsPage} />
        <Route path="/jobs" component={JobsPage} />
        <Route path="/history" component={HistoryPage} />
        <Route path="/batch-runs/new" component={NewBatchRunPage} />
        <Route path="/batch-runs/:id" component={BatchRunDetailPage} />
        <Route path="/batch-runs" component={BatchRunsPage} />
        <Route path="/settings" component={SettingsPage} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="dark" enableSystem={false}>
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <Router />
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
