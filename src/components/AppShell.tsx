import React from 'react';
import {
  Calculator,
  Gift,
  Home,
  LayoutDashboard,
  PlusCircle,
  ShieldCheck,
  UserCircle,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { LEGAL_POLICIES } from '../lib/legalPolicies';
import { buildPathForRoute } from '../lib/seo';
import { AppView, LegalPolicyKey } from '../types/pennyvault';
import { PennyVaultLogo } from './PennyVaultLogo';

interface AppShellProps {
  activeView: AppView;
  activePolicy?: LegalPolicyKey;
  onNavigate: (view: AppView, policyKey?: LegalPolicyKey) => void;
  children: React.ReactNode;
}

const INFO_LINKS: { id: AppView; label: string }[] = [
  { id: 'about', label: 'About PennyVault' },
  { id: 'how-it-works', label: 'How It Works' },
  { id: 'supported-cards', label: 'Supported Cards' },
  { id: 'penny-points', label: 'Penny Points Explained' },
  { id: 'security-trust', label: 'Security & Trust' },
  { id: 'faq', label: 'FAQ' },
  { id: 'coming-soon', label: 'Coming Soon' },
  { id: 'contact', label: 'Contact & Support' },
];

export function AppShell({ activeView, activePolicy, onNavigate, children }: AppShellProps) {
  const { user, profile, isAdmin, signInWithGoogle, authError, clearAuthError } = useAuth();

  const desktopNavItems: { id: AppView; label: string }[] = [
    { id: 'dashboard', label: 'Dashboard' },
    { id: 'trade-in', label: 'Trade-In' },
    { id: 'calculator', label: 'Calculator' },
    { id: 'rewards', label: 'Rewards' },
    ...(isAdmin ? [{ id: 'admin' as AppView, label: 'Admin' }] : [{ id: 'how-it-works' as AppView, label: 'How It Works' }]),
  ];

  const mobileTabs: { id: AppView; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: 'landing', label: 'Home', icon: Home },
    { id: 'dashboard', label: 'Vault', icon: LayoutDashboard },
    { id: 'trade-in', label: 'Trade-In', icon: PlusCircle },
    { id: 'calculator', label: 'Calc', icon: Calculator },
    { id: 'rewards', label: 'Rewards', icon: Gift },
  ];

  const firstName =
    profile?.displayName?.split(' ')[0] ||
    user?.displayName?.split(' ')[0] ||
    'Account';

  function handleLinkClick(
    e: React.MouseEvent<HTMLAnchorElement>,
    view: AppView,
    policyKey?: LegalPolicyKey
  ) {
    e.preventDefault();
    onNavigate(view, policyKey);
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#111317] text-[#F1F3F5]">
      {/* Desktop Top Bar: Strict 3-Zone Contract */}
      <header className="sticky top-0 z-40 bg-[#111317]/90 backdrop-blur-md border-b border-[#262A34]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-12 md:h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand mark */}
          <a
            href={buildPathForRoute('landing')}
            onClick={(e) => handleLinkClick(e, 'landing')}
            className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87A4B] rounded-lg"
            aria-label="PennyVault Home"
          >
            <PennyVaultLogo size={30} />
          </a>

          {/* Zone 2: Concise single-line desktop nav links */}
          <nav
            aria-label="Primary navigation"
            className="hidden md:flex items-center gap-7 text-sm font-medium"
          >
            {desktopNavItems.map((item) => {
              const isActive = activeView === item.id;
              return (
                <a
                  key={item.id}
                  href={buildPathForRoute(item.id)}
                  onClick={(e) => handleLinkClick(e, item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative py-1.5 whitespace-nowrap shrink-0 transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C87A4B] rounded ${
                    isActive
                      ? 'text-[#F1F3F5] font-semibold'
                      : 'text-[#9BA3B0] hover:text-[#F1F3F5]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute left-0 right-0 -bottom-[17px] h-0.5 bg-[#C87A4B]"
                    />
                  )}
                </a>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <div className="flex items-center gap-2 shrink-0">
            {isAdmin && (
              <a
                href={buildPathForRoute('admin')}
                onClick={(e) => handleLinkClick(e, 'admin')}
                className="md:hidden min-h-[40px] min-w-[40px] inline-flex items-center justify-center rounded-lg text-[#10B981] hover:bg-[#1E222A] transition-colors"
                aria-label="Open Admin Dashboard"
              >
                <ShieldCheck className="w-5 h-5" />
              </a>
            )}
            {user ? (
              <button
                type="button"
                onClick={() => onNavigate('profile')}
                className={`min-h-[40px] px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-medium inline-flex items-center gap-2 border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeView === 'profile'
                    ? 'bg-[#20242C] border-[#C87A4B] text-[#F1F3F5]'
                    : 'bg-[#181B21] border-[#2A2F3A] text-[#E5E7EB] hover:border-[#C87A4B]/70'
                }`}
              >
                <UserCircle className="w-4 h-4 text-[#D89060] shrink-0" />
                <span className="max-w-[110px] truncate">{firstName}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Non-blocking Auth Error Notice */}
      {authError && (
        <div
          role="alert"
          className="bg-[#2A1818] border-b border-[#7F2929] px-4 py-2.5 text-sm text-[#FCA5A5]"
        >
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-4">
            <span>{authError}</span>
            <button
              type="button"
              onClick={clearAuthError}
              className="text-xs font-semibold underline hover:text-white shrink-0"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 w-full pb-8 md:pb-12">{children}</main>

      {/* Structured Public Footer (Responsive for Desktop + Mobile) */}
      <footer className="border-t border-[#222630] bg-[#0E1014] pb-20 md:pb-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-10 space-y-8 text-xs text-[#8891A0]">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-8">
            <div className="md:col-span-4 space-y-2">
              <p className="font-display text-sm font-semibold text-[#E5E7EB]">
                PennyVault
              </p>
              <p className="leading-relaxed">
                Every Penny Deserves a Second Chance. Micro-balance gift card recovery platform
                currently operating in Phase 2 synthetic development mode.
              </p>
              <p className="text-[11px] text-[#6B7280]">
                All policies are drafts pending formal legal review before commercial launch.
              </p>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="font-semibold text-[#D1D5DB] uppercase tracking-wider text-[11px]">
                Platform & Information
              </p>
              <nav aria-label="Information links" className="grid grid-cols-2 gap-y-2 gap-x-4">
                {INFO_LINKS.map((link) => (
                  <a
                    key={link.id}
                    href={buildPathForRoute(link.id)}
                    onClick={(e) => handleLinkClick(e, link.id)}
                    className={`hover:text-[#F1F3F5] transition-colors ${
                      activeView === link.id ? 'text-[#D89060] font-semibold' : ''
                    }`}
                  >
                    {link.label}
                  </a>
                ))}
              </nav>
            </div>

            <div className="md:col-span-4 space-y-3">
              <p className="font-semibold text-[#D1D5DB] uppercase tracking-wider text-[11px]">
                Legal & Compliance (Drafts)
              </p>
              <nav aria-label="Legal policy links" className="grid grid-cols-2 gap-y-2 gap-x-4">
                {LEGAL_POLICIES.map((policy) => {
                  const isActivePolicy =
                    activeView === 'legal' && activePolicy === policy.key;
                  return (
                    <a
                      key={policy.key}
                      href={buildPathForRoute('legal', policy.key)}
                      onClick={(e) => handleLinkClick(e, 'legal', policy.key)}
                      className={`hover:text-[#F1F3F5] transition-colors truncate ${
                        isActivePolicy ? 'text-[#D89060] font-semibold' : ''
                      }`}
                    >
                      {policy.shortTitle}
                    </a>
                  );
                })}
              </nav>
            </div>
          </div>
        </div>
      </footer>

      {/* Mobile Bottom Tab Bar: 64px + 48px top = 112px (<15% of 844px viewport) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-[#14171D]/95 backdrop-blur-md border-t border-[#262A34] pb-safe"
      >
        <div className="grid grid-cols-5 h-16 items-center">
          {mobileTabs.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeView === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onNavigate(tab.id)}
                className={`min-h-[44px] flex flex-col items-center justify-center gap-1 transition-colors ${
                  isActive ? 'text-[#D89060]' : 'text-[#8E96A4] hover:text-[#E5E7EB]'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span className="text-[11px] font-medium tracking-tight leading-none">
                  {tab.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
