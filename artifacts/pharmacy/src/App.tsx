import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import { Layout } from "@/components/Layout";
import NotFound from "@/pages/not-found";

import Dashboard from "@/pages/dashboard";
import Medicines from "@/pages/medicines/index";
import NewMedicine from "@/pages/medicines/new";
import EditMedicine from "@/pages/medicines/edit";
import Sales from "@/pages/sales/index";
import NewSale from "@/pages/sales/new";
import Purchases from "@/pages/purchases/index";
import NewPurchase from "@/pages/purchases/new";
import Suppliers from "@/pages/suppliers/index";
import Reports from "@/pages/reports/index";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

function Router() {
  return (
    <Layout>
      <Switch>
        <Route path="/" component={Dashboard} />
        <Route path="/medicines" component={Medicines} />
        <Route path="/medicines/new" component={NewMedicine} />
        <Route path="/medicines/:id/edit" component={EditMedicine} />
        <Route path="/sales" component={Sales} />
        <Route path="/sales/new" component={NewSale} />
        <Route path="/purchases" component={Purchases} />
        <Route path="/purchases/new" component={NewPurchase} />
        <Route path="/suppliers" component={Suppliers} />
        <Route path="/reports" component={Reports} />
        <Route component={NotFound} />
      </Switch>
    </Layout>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light">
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
