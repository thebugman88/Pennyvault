import { useEffect, useState } from 'react';
import { CheckCircle2, FileText, Scale } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { fetchUserPolicyAcceptances, recordPolicyAcceptance } from '../lib/firestoreService';
import { getLegalPolicy, LEGAL_POLICIES } from '../lib/legalPolicies';
import { LegalPolicyKey, PolicyAcceptanceRecord } from '../types/pennyvault';

interface LegalPageProps {
  policyKey: LegalPolicyKey;
  onSelectPolicy: (key: LegalPolicyKey) => void;
}

export function LegalPage({ policyKey, onSelectPolicy }: LegalPageProps) {
  const { user, signInWithGoogle } = useAuth();
  const policy = getLegalPolicy(policyKey);
  const [acceptances, setAcceptances] = useState<PolicyAcceptanceRecord[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [justRecorded, setJustRecorded] = useState(false);

  useEffect(() => {
    setJustRecorded(false);
    setError(null);
    if (!user) {
      setAcceptances([]);
      return;
    }
    void fetchUserPolicyAcceptances(user.uid)
      .then((items) => setAcceptances(items))
      .catch(() => setAcceptances([]));
  }, [user, policyKey]);

  const existingRecord = acceptances.find(
    (a) => a.policyKey === policy.key && a.policyVersion === policy.version
  );

  async function handleAcknowledge() {
    if (!user) return;
    setSaving(true);
    setError(null);
    try {
      const created = await recordPolicyAcceptance({
        user,
        policyKey: policy.key,
        policyVersion: policy.version,
      });
      setAcceptances((prev) => [created, ...prev]);
      setJustRecorded(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save policy acknowledgement.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 lg:py-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Policy Directory Sidebar */}
        <aside className="lg:col-span-4 space-y-4">
          <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#D89060]">
              <Scale className="w-4 h-4" />
              <span>Draft Policy Library (14 Documents)</span>
            </div>
            <nav aria-label="Legal policy navigation" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-1 gap-1.5">
              {LEGAL_POLICIES.map((item) => {
                const active = item.key === policy.key;
                return (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => onSelectPolicy(item.key)}
                    className={`w-full text-left px-3 py-2.5 rounded-xl text-xs sm:text-sm transition-colors flex items-center justify-between gap-2 cursor-pointer ${
                      active
                        ? 'bg-[#222731] border border-[#C87A4B]/70 text-[#F1F3F5] font-semibold'
                        : 'text-[#9BA3B0] hover:bg-[#1E222A] hover:text-[#F1F3F5] border border-transparent'
                    }`}
                  >
                    <span className="truncate">{item.shortTitle}</span>
                    <FileText className="w-3.5 h-3.5 shrink-0 opacity-60" />
                  </button>
                );
              })}
            </nav>
          </div>
        </aside>

        {/* Active Policy Document */}
        <article className="lg:col-span-8 space-y-6">
          <div className="rounded-2xl bg-[#221D19] border border-[#C87A4B]/50 p-5 space-y-1.5">
            <p className="text-xs font-semibold text-[#D89060] uppercase tracking-wider">
              Draft Policy — Requires Professional Legal Review Before Public Launch
            </p>
            <p className="text-xs sm:text-sm text-[#D1D5DB] leading-relaxed">
              This document is an architectural draft for pre-launch synthetic sandbox planning. It
              does not constitute final legal advice or an active commercial contract.
            </p>
          </div>

          <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 sm:p-8 space-y-6">
            <header className="space-y-2 pb-5 border-b border-[#242832]">
              <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-[#8E96A4]">
                <span>Version: {policy.version}</span>
                <span>Updated: {policy.lastUpdated}</span>
              </div>
              <h1 className="font-display text-2xl sm:text-3xl font-bold text-[#F1F3F5]">
                {policy.title}
              </h1>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">{policy.summary}</p>
            </header>

            <div className="space-y-6">
              {policy.sections.map((sec) => (
                <section key={sec.heading} className="space-y-2">
                  <h2 className="font-display text-base sm:text-lg font-semibold text-[#F1F3F5]">
                    {sec.heading}
                  </h2>
                  <p className="text-sm text-[#A3ABB8] leading-relaxed">{sec.body}</p>
                </section>
              ))}
            </div>

            {/* Policy Version Consent Tracking */}
            <div className="pt-6 border-t border-[#242832] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              {error && (
                <p role="alert" className="text-xs text-[#FCA5A5]">
                  {error}
                </p>
              )}

              {!user ? (
                <>
                  <p className="text-xs text-[#9BA3B0]">
                    Sign in to test versioned policy acknowledgement logging in Firestore.
                  </p>
                  <button
                    type="button"
                    onClick={() => void signInWithGoogle()}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-xs font-semibold shrink-0 cursor-pointer"
                  >
                    Sign In to Acknowledge Draft
                  </button>
                </>
              ) : existingRecord || justRecorded ? (
                <div className="flex items-center gap-2 text-xs sm:text-sm text-[#10B981] font-medium">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>
                    Draft acknowledgement logged for version{' '}
                    <span className="font-mono">{policy.version}</span>
                  </span>
                </div>
              ) : (
                <>
                  <p className="text-xs text-[#9BA3B0]">
                    Record your acknowledgement of draft version{' '}
                    <span className="font-mono text-[#E5E7EB]">{policy.version}</span>.
                  </p>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleAcknowledge()}
                    className="min-h-[40px] px-4 py-2 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#0D1114] text-xs font-semibold shrink-0 cursor-pointer disabled:opacity-50"
                  >
                    {saving ? 'Recording...' : 'Acknowledge Draft Policy'}
                  </button>
                </>
              )}
            </div>
          </div>
        </article>
      </div>
    </div>
  );
}
