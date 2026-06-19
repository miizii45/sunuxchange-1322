import { Route, Switch } from "wouter";
import Landing from "./pages/landing";
import { SignIn, SignUp } from "./pages/auth";
import { Provider } from "./components/provider";
import { ProtectedRoute } from "./components/protected-route";
import { AgentFeedback } from "@runablehq/website-runtime";

import Dashboard from "./pages/dashboard";
import Kyc from "./pages/kyc";
import Ads from "./pages/ads";
import AdNew from "./pages/ad-new";
import AdDetail from "./pages/ad-detail";
import MyAds from "./pages/my-ads";
import Transactions from "./pages/transactions";
import TransactionDetail from "./pages/transaction-detail";
import Wallet from "./pages/wallet";
import Messages from "./pages/messages";
import Notifications from "./pages/notifications";
import Admin from "./pages/admin";
import { DisputesList, DisputeNew, DisputeDetail } from "./pages/disputes";

function P({ children }: { children: React.ReactNode }) {
  return <ProtectedRoute>{children}</ProtectedRoute>;
}

function App() {
  return (
    <Provider>
      <Switch>
        <Route path="/" component={Landing} />
        <Route path="/connexion" component={SignIn} />
        <Route path="/inscription" component={SignUp} />

        <Route path="/app"><P><Dashboard /></P></Route>
        <Route path="/app/kyc"><P><Kyc /></P></Route>

        <Route path="/app/annonces"><P><Ads /></P></Route>
        <Route path="/app/annonces/nouvelle"><P><AdNew /></P></Route>
        <Route path="/app/annonces/mes-annonces"><P><MyAds /></P></Route>
        <Route path="/app/annonces/:id"><P><AdDetail /></P></Route>

        <Route path="/app/transactions"><P><Transactions /></P></Route>
        <Route path="/app/transactions/:id"><P><TransactionDetail /></P></Route>

        <Route path="/app/portefeuille"><P><Wallet /></P></Route>

        <Route path="/app/messages"><P><Messages /></P></Route>
        <Route path="/app/messages/:id"><P><Messages /></P></Route>

        <Route path="/app/litiges"><P><DisputesList /></P></Route>
        <Route path="/app/litiges/nouveau/:txId"><P><DisputeNew /></P></Route>
        <Route path="/app/litiges/:id"><P><DisputeDetail /></P></Route>

        <Route path="/app/notifications"><P><Notifications /></P></Route>

        <Route path="/admin"><ProtectedRoute admin><Admin /></ProtectedRoute></Route>

        <Route>404 — Page introuvable</Route>
      </Switch>
      {import.meta.env.DEV && <AgentFeedback />}
    </Provider>
  );
}

export default App;
