import { BrowserRouter } from "react-router-dom";
import { PowerAppsProvider } from "./providers/PowerAppsProvider";
import { MainLayout } from "./layouts/MainLayout";
import { AppRoutes } from "./routes";

export function App() {
  return (
    <PowerAppsProvider>
      <BrowserRouter>
        <MainLayout>
          <AppRoutes />
        </MainLayout>
      </BrowserRouter>
    </PowerAppsProvider>
  );
}
