import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "next-themes";
import NotFound from "@/pages/not-found";

import { AuthProvider } from "@/contexts/AuthContext";
import { ProtectedRoute } from "@/components/ProtectedRoute";
import { Layout } from "@/components/Layout";

import Login from "@/pages/login";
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
    <Switch>
      <Route path="/login" component={Login} />
      
      {/* Protected Routes */}
      <Route path="/">
        <ProtectedRoute>
          <Layout>
            <Dashboard />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/medicines">
        <ProtectedRoute>
          <Layout>
            <Medicines />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/medicines/new">
        <ProtectedRoute>
          <Layout>
            <NewMedicine />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/medicines/:id/edit">
        <ProtectedRoute>
          <Layout>
            <EditMedicine />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/sales">
        <ProtectedRoute>
          <Layout>
            <Sales />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/sales/new">
        <ProtectedRoute>
          <Layout>
            <NewSale />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/purchases">
        <ProtectedRoute>
          <Layout>
            <Purchases />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/purchases/new">
        <ProtectedRoute>
          <Layout>
            <NewPurchase />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/suppliers">
        <ProtectedRoute>
          <Layout>
            <Suppliers />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route path="/reports">
        <ProtectedRoute>
          <Layout>
            <Reports />
          </Layout>
        </ProtectedRoute>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <ThemeProvider attribute="class" defaultTheme="light">
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AuthProvider>
              <Router />
            </AuthProvider>
          </WouterRouter>
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ThemeProvider>
  );
}

export default App;
