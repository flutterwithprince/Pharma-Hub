import { Link, useLocation } from "wouter";
import { useAuth } from "@/contexts/AuthContext";
import { 
  LayoutDashboard, 
  Pill, 
  ShoppingCart, 
  Truck, 
  Building2, 
  BarChart3,
  LogOut,
  Moon,
  Sun,
  Menu
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTheme } from "next-themes";
import { 
  Sidebar, 
  SidebarContent, 
  SidebarHeader,
  SidebarGroup,
  SidebarGroupContent,
  SidebarMenu,
  SidebarMenuItem,
  SidebarMenuButton,
  SidebarProvider,
  SidebarTrigger,
  SidebarFooter
} from "@/components/ui/sidebar";
import { useGetDashboardStats } from "@workspace/api-client-react";
import { Badge } from "@/components/ui/badge";

export function Layout({ children }: { children: React.ReactNode }) {
  const [location] = useLocation();
  const { logout, user } = useAuth();
  const { theme, setTheme } = useTheme();

  const { data: stats } = useGetDashboardStats({
    query: {
      enabled: !!user,
      refetchInterval: 30000, // Refresh every 30s for badges
    }
  });

  const navItems = [
    { href: "/", label: "Dashboard", icon: LayoutDashboard },
    { 
      href: "/medicines", 
      label: "Inventory", 
      icon: Pill,
      badge: stats?.lowStockCount ? <Badge variant="destructive" className="ml-auto flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-[10px]">{stats.lowStockCount}</Badge> : null
    },
    { href: "/sales", label: "Sales & Billing", icon: ShoppingCart },
    { href: "/purchases", label: "Purchases", icon: Truck },
    { href: "/suppliers", label: "Suppliers", icon: Building2 },
    { href: "/reports", label: "Reports", icon: BarChart3 },
  ];

  return (
    <SidebarProvider>
      <div className="flex min-h-screen w-full bg-background">
        <Sidebar className="border-r">
          <SidebarHeader className="border-b px-4 py-4 flex items-center h-16">
            <div className="flex items-center gap-2 font-bold text-primary text-xl">
              <Pill className="w-6 h-6" />
              <span>PharmaCore</span>
            </div>
          </SidebarHeader>
          <SidebarContent>
            <SidebarGroup>
              <SidebarGroupContent>
                <SidebarMenu className="mt-4 gap-1 px-2">
                  {navItems.map((item) => {
                    const isActive = location === item.href || (item.href !== "/" && location.startsWith(item.href));
                    return (
                      <SidebarMenuItem key={item.href}>
                        <SidebarMenuButton 
                          asChild 
                          isActive={isActive} 
                          tooltip={item.label}
                          className={isActive ? "bg-primary/10 text-primary hover:bg-primary/15 hover:text-primary font-medium" : ""}
                        >
                          <Link href={item.href} className="flex items-center gap-3">
                            <item.icon className="w-4 h-4" />
                            <span>{item.label}</span>
                            {item.badge}
                          </Link>
                        </SidebarMenuButton>
                      </SidebarMenuItem>
                    );
                  })}
                </SidebarMenu>
              </SidebarGroupContent>
            </SidebarGroup>
          </SidebarContent>
          <SidebarFooter className="border-t p-4">
            <div className="flex items-center justify-between">
              <div className="flex flex-col text-sm">
                <span className="font-semibold">{user?.name}</span>
                <span className="text-muted-foreground text-xs capitalize">{user?.role}</span>
              </div>
              <Button variant="ghost" size="icon" onClick={() => logout()} title="Logout">
                <LogOut className="w-4 h-4" />
              </Button>
            </div>
          </SidebarFooter>
        </Sidebar>

        <div className="flex flex-col flex-1 min-w-0">
          <header className="h-16 border-b flex items-center justify-between px-4 bg-card sticky top-0 z-10">
            <div className="flex items-center gap-2">
              <SidebarTrigger />
            </div>
            <div className="flex items-center gap-4">
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              >
                {theme === "dark" ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
              </Button>
            </div>
          </header>
          <main className="flex-1 overflow-auto bg-muted/30">
            <div className="p-6 md:p-8 max-w-[1400px] mx-auto">
              {children}
            </div>
          </main>
        </div>
      </div>
    </SidebarProvider>
  );
}
