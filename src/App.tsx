import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AuthProvider } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AppShell } from './components/AppShell';
import { LandingPage } from './components/LandingPage';
import { UserDashboard } from './components/UserDashboard';
import { TradeInPage } from './components/TradeInPage';
import { RewardCalculator } from './components/RewardCalculator';
import { RewardsPage } from './components/RewardsPage';
import { ProfileSettingsPage } from './components/ProfileSettingsPage';
import { AdminDashboard } from './components/AdminDashboard';
import { InfoPages } from './components/InfoPages';
import { LegalPage } from './components/LegalPage';
import {
  applySeoToDocument,
  buildPathForRoute,
  resolveRouteFromLocation,
} from './lib/seo';
import { AppView, LegalPolicyKey, TradeInCard } from './types/pennyvault';

function getInitialRoute(): { view: AppView; policyKey: LegalPolicyKey } {
  if (typeof window === 'undefined') {
    return { view: 'landing', policyKey: 'terms-of-service' };
  }
  return resolveRouteFromLocation(
    window.location.pathname,
    window.location.search,
    window.location.hash
  );
}

function PennyVaultRouter() {
  const initial = getInitialRoute();
  const [activeView, setActiveView] = useState<AppView>(initial.view);
  const [activePolicy, setActivePolicy] = useState<LegalPolicyKey>(initial.policyKey);
  const [calculatorDraftCards, setCalculatorDraftCards] = useState<TradeInCard[]>([]);

  useEffect(() => {
    applySeoToDocument(activeView, activePolicy);
  }, [activeView, activePolicy]);

  useEffect(() => {
    const onPopState = () => {
      const next = resolveRouteFromLocation(
        window.location.pathname,
        window.location.search,
        window.location.hash
      );
      setActiveView(next.view);
      setActivePolicy(next.policyKey);
    };
    window.addEventListener('popstate', onPopState);
    window.addEventListener('hashchange', onPopState);
    return () => {
      window.removeEventListener('popstate', onPopState);
      window.removeEventListener('hashchange', onPopState);
    };
  }, []);

  function handleNavigate(nextView: AppView, policyKey?: LegalPolicyKey) {
    const nextPolicy = policyKey ?? activePolicy;
    setActiveView(nextView);
    if (policyKey) {
      setActivePolicy(policyKey);
    }
    if (typeof window !== 'undefined') {
      const nextPath = buildPathForRoute(nextView, nextPolicy);
      if (window.location.pathname !== nextPath || window.location.hash) {
        window.history.pushState(null, '', nextPath);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }

  function handleSendCalculatorToTradeIn(cards: TradeInCard[]) {
    setCalculatorDraftCards(cards);
    handleNavigate('trade-in');
  }

  const isInfoView =
    activeView === 'about' ||
    activeView === 'how-it-works' ||
    activeView === 'faq' ||
    activeView === 'contact' ||
    activeView === 'supported-cards' ||
    activeView === 'penny-points' ||
    activeView === 'security-trust' ||
    activeView === 'coming-soon';

  return (
    <AppShell activeView={activeView} activePolicy={activePolicy} onNavigate={handleNavigate}>
      <AnimatePresence mode="wait">
        <motion.div
          key={activeView === 'legal' ? `legal-${activePolicy}` : activeView}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {activeView === 'landing' && <LandingPage onNavigate={handleNavigate} />}
          {activeView === 'dashboard' && <UserDashboard onNavigate={handleNavigate} />}
          {activeView === 'trade-in' && (
            <TradeInPage
              initialDraftCards={calculatorDraftCards}
              onClearInitialDraft={() => setCalculatorDraftCards([])}
              onNavigate={handleNavigate}
            />
          )}
          {activeView === 'calculator' && (
            <RewardCalculator onSendToTradeIn={handleSendCalculatorToTradeIn} />
          )}
          {activeView === 'rewards' && <RewardsPage onNavigate={handleNavigate} />}
          {activeView === 'profile' && <ProfileSettingsPage onNavigate={handleNavigate} />}
          {activeView === 'admin' && <AdminDashboard />}
          {isInfoView && <InfoPages view={activeView} onNavigate={handleNavigate} />}
          {activeView === 'legal' && (
            <LegalPage
              policyKey={activePolicy}
              onSelectPolicy={(key) => handleNavigate('legal', key)}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </AppShell>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <PennyVaultRouter />
      </AuthProvider>
    </ErrorBoundary>
  );
}
