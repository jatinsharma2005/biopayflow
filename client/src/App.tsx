import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import P2PApp from "@/pages/p2p-app.tsx";
import MerchantPortal from "@/pages/merchant-portal.tsx";
import NotFound from "@/pages/not-found";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Smartphone, Store } from "lucide-react";

function AppSelector() {
  const [currentApp, setCurrentApp] = useState<"p2p" | "merchant">("p2p");

  return (
    <div className="min-h-screen bg-background">
      {/* App Selector */}
      <div className="fixed top-4 right-4 z-50">
        <div className="bg-card rounded-lg shadow-lg p-2 flex space-x-2">
          <Button
            size="sm"
            variant={currentApp === "p2p" ? "default" : "ghost"}
            onClick={() => setCurrentApp("p2p")}
            className="flex items-center gap-2"
            data-testid="button-select-p2p"
          >
            <Smartphone className="w-4 h-4" />
            P2P Mobile
          </Button>
          <Button
            size="sm"
            variant={currentApp === "merchant" ? "default" : "ghost"}
            onClick={() => setCurrentApp("merchant")}
            className="flex items-center gap-2"
            data-testid="button-select-merchant"
          >
            <Store className="w-4 h-4" />
            Merchant Portal
          </Button>
        </div>
      </div>

      {/* App Content */}
      <div className="animate-fade-in">
        {currentApp === "p2p" ? <P2PApp /> : <MerchantPortal />}
      </div>
    </div>
  );
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={AppSelector} />
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
