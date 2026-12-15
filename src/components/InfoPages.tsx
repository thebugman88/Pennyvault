import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Coins,
  HelpCircle,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { formatApiErrorMessage, submitSupportTicketApi } from '../lib/apiClient';
import { centsToDollarsString } from '../lib/pennyMath';
import { SupportTopic, VALIDATION_LIMITS } from '../lib/validationConstants';
import {
  ABOUT_SECTIONS,
  FAQ_ITEMS,
  HOW_IT_WORKS_STEPS,
  PENNY_POINTS_SECTIONS,
  ROADMAP_MILESTONES,
  SECURITY_TRUST_SECTIONS,
  SYNTHETIC_SUPPORTED_CATEGORIES,
} from '../lib/infoContent';
import { AppView } from '../types/pennyvault';

interface InfoPagesProps {
  view: Extract<
    AppView,
    | 'about'
    | 'how-it-works'
    | 'faq'
    | 'contact'
    | 'supported-cards'
    | 'penny-points'
    | 'security-trust'
    | 'coming-soon'
  >;
  onNavigate: (view: AppView) => void;
}

function DevelopmentNoticeBanner() {
  return (
    <div className="rounded-2xl bg-[#1A1D24] border border-[#C87A4B]/40 p-5 flex items-start gap-3.5">
      <AlertTriangle className="w-5 h-5 text-[#D89060] shrink-0 mt-0.5" />
      <div className="space-y-1">
        <p className="text-sm font-semibold text-[#F1F3F5]">
          Pre-Launch Development Notice (Synthetic Sandbox)
        </p>
        <p className="text-xs sm:text-sm text-[#A3ABB8] leading-relaxed">
          PennyVault is currently in development. Real gift card acquisition, live balance
          verification, commercial merchant partnerships, and live reward redemptions are not yet
          available.
        </p>
      </div>
    </div>
  );
}

const TOPIC_LABELS: Record<SupportTopic, string> = {
  general: 'General Inquiry',
  sandbox_feedback: 'Synthetic Sandbox Feedback',
  security: 'Security & Vulnerability Report',
  privacy_legal: 'Privacy & Policy Question',
  accessibility: 'Accessibility Feedback',
};

function ContactSupportSection() {
  const { user, profile, signInWithGoogle } = useAuth();
  const [senderName, setSenderName] = useState(
    profile?.displayName || user?.displayName || ''
  );
  const [topic, setTopic] = useState<SupportTopic>('general');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setSubmitting(true);
    setError(null);
    setTicketId(null);
    try {
      const result = await submitSupportTicketApi({
        senderName: senderName || profile?.displayName || user.displayName || 'Member',
        topic,
        message,
      });
      setTicketId(result.ticketId);
      setMessage('');
    } catch (err) {
      setError(formatApiErrorMessage(err, 'Could not send support request.'));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className="lg:col-span-5 space-y-5">
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-4">
          <Mail className="w-6 h-6 text-[#D89060]" />
          <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
            Support & Feedback Channels
          </h2>
          <p className="text-sm text-[#9BA3B0] leading-relaxed">
            Questions about our micro-balance gift card recovery roadmap, security rules, or privacy
            policies can be logged directly to our protected Firestore support queue.
          </p>
          <div className="pt-2 border-t border-[#242832] space-y-2 text-xs text-[#9BA3B0]">
            <p>Response Window: Pre-launch review queue</p>
            <p>Note: Never include real gift card PINs, codes, or financial credentials.</p>
          </div>
        </div>
      </div>

      <div className="lg:col-span-7 bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-5">
        {!user ? (
          <div className="py-6 text-center space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
              Sign In to Submit a Support Request
            </h2>
            <p className="text-sm text-[#9BA3B0] max-w-md mx-auto">
              To prevent automated spam and bind requests to a verified account, support messages
              require Google Sign-In.
            </p>
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-sm font-semibold transition-colors cursor-pointer"
            >
              Sign In with Google
            </button>
          </div>
        ) : (
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
            <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">
              Send a Protected Support Message
            </h2>

            {error && (
              <div role="alert" className="rounded-xl bg-[#2A1818] border border-[#7F2929] p-3 text-sm text-[#FCA5A5]">
                {error}
              </div>
            )}

            {ticketId && (
              <div className="rounded-xl bg-[#0F241D] border border-[#1E523F] p-4 flex items-start gap-2.5 text-sm text-[#6EE7B7]">
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
                <div>
                  <p className="font-semibold">Support request logged</p>
                  <p className="text-xs font-mono mt-0.5">Reference ID: {ticketId}</p>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <label htmlFor="support-name" className="block text-xs font-medium text-[#9BA3B0]">
                  Your Name
                </label>
                <input
                  id="support-name"
                  type="text"
                  maxLength={80}
                  required
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111317] border border-[#2C323E] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
                />
              </div>

              <div className="space-y-1.5">
                <label htmlFor="support-topic" className="block text-xs font-medium text-[#9BA3B0]">
                  Topic
                </label>
                <select
                  id="support-topic"
                  value={topic}
                  onChange={(e) => setTopic(e.target.value as SupportTopic)}
                  className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111317] border border-[#2C323E] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
                >
                  {VALIDATION_LIMITS.SUPPORT_TOPICS.map((t) => (
                    <option key={t} value={t}>
                      {TOPIC_LABELS[t]}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="support-message" className="block text-xs font-medium text-[#9BA3B0]">
                Message (minimum 10 characters · do not include real card numbers)
              </label>
              <textarea
                id="support-message"
                rows={4}
                minLength={10}
                maxLength={1000}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your question, feedback, or security observation..."
                className="w-full p-3.5 rounded-xl bg-[#111317] border border-[#2C323E] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-sm font-semibold transition-colors cursor-pointer disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Support Request'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}

export function InfoPages({ view, onNavigate }: InfoPagesProps) {
  const headers: Record<InfoPagesProps['view'], { eyebrow: string; title: string; subtitle: string }> = {
    about: {
      eyebrow: 'Mission & Foundation',
      title: 'About PennyVault',
      subtitle: 'Building a responsible way to recover forgotten micro-balance gift card value.',
    },
    'how-it-works': {
      eyebrow: 'Process & Tiers',
      title: 'How PennyVault Works',
      subtitle: 'Individual and bulk micro-balance gift card recovery mechanics explained step by step.',
    },
    faq: {
      eyebrow: 'Answers',
      title: 'Frequently Asked Questions',
      subtitle: 'Clear answers about eligibility, Penny Points, security, and pre-launch status.',
    },
    contact: {
      eyebrow: 'Support',
      title: 'Contact & Support',
      subtitle: 'Reach out with questions, prototype feedback, or security disclosures.',
    },
    'supported-cards': {
      eyebrow: 'Sandbox Catalog',
      title: 'Supported Gift Cards (Synthetic Only)',
      subtitle: 'Placeholder categories available in the synthetic test trade-in simulator.',
    },
    'penny-points': {
      eyebrow: 'Reward Unit',
      title: 'Penny Points Explained',
      subtitle: 'Simple 100-points-per-dollar accounting with transparent tier shares.',
    },
    'security-trust': {
      eyebrow: 'Architecture',
      title: 'Security & Trust',
      subtitle: 'How PennyVault protects user identity, database integrity, and operational limits.',
    },
    'coming-soon': {
      eyebrow: 'Roadmap',
      title: 'Coming Soon to PennyVault',
      subtitle: 'Phased engineering milestones between today’s prototype and future live operations.',
    },
  };

  const current = headers[view];

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-8">
      <header className="space-y-2 max-w-3xl">
        <p className="text-xs font-medium text-[#D89060] uppercase tracking-wider">
          {current.eyebrow}
        </p>
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#F1F3F5]">
          {current.title}
        </h1>
        <p className="text-sm sm:text-base text-[#9BA3B0] leading-relaxed">{current.subtitle}</p>
      </header>

      <DevelopmentNoticeBanner />

      {view === 'about' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {ABOUT_SECTIONS.map((item) => (
            <article key={item.heading} className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-3">
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">{item.heading}</h2>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">{item.body}</p>
            </article>
          ))}
        </div>
      )}

      {view === 'how-it-works' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {HOW_IT_WORKS_STEPS.map((step) => (
            <article key={step.heading} className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-2.5">
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">{step.heading}</h2>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">{step.body}</p>
            </article>
          ))}
        </div>
      )}

      {view === 'faq' && (
        <div className="space-y-4">
          {FAQ_ITEMS.map((item) => (
            <article key={item.question} className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-2">
              <h2 className="font-display text-base sm:text-lg font-semibold text-[#F1F3F5] flex items-start gap-2.5">
                <HelpCircle className="w-5 h-5 text-[#D89060] shrink-0 mt-0.5" />
                <span>{item.question}</span>
              </h2>
              <p className="text-sm text-[#9BA3B0] leading-relaxed pl-7">{item.answer}</p>
            </article>
          ))}
        </div>
      )}

      {view === 'contact' && <ContactSupportSection />}

      {view === 'supported-cards' && (
        <div className="space-y-5">
          <p className="text-sm text-[#9BA3B0] max-w-3xl">
            The items below represent synthetic sandbox records used strictly for testing the
            calculator and trade-in workflows. Listing a category does not imply any affiliation,
            endorsement, or active integration with any real brand.
          </p>
          <div className="bg-[#181B21] border border-[#262B35] rounded-2xl overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#242832] text-xs text-[#8E96A4]">
                    <th className="py-3.5 px-5 font-medium">Synthetic Merchant Label</th>
                    <th className="py-3.5 px-4 font-medium">Category</th>
                    <th className="py-3.5 px-4 font-medium">Sandbox Code</th>
                    <th className="py-3.5 px-5 font-medium text-right">Sample Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#222630] text-sm">
                  {SYNTHETIC_SUPPORTED_CATEGORIES.map((card) => (
                    <tr key={card.id}>
                      <td className="py-3.5 px-5 font-medium text-[#F1F3F5]">{card.merchant}</td>
                      <td className="py-3.5 px-4 text-[#9BA3B0]">{card.category}</td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#8E96A4]">
                        {card.testLabel}
                      </td>
                      <td className="py-3.5 px-5 text-right font-mono text-[#10B981] tabular-nums">
                        {centsToDollarsString(card.balanceCents)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {view === 'penny-points' && (
        <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
          {PENNY_POINTS_SECTIONS.map((item) => (
            <article key={item.heading} className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-3">
              <Coins className="w-5 h-5 text-[#10B981]" />
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">{item.heading}</h2>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">{item.body}</p>
            </article>
          ))}
        </div>
      )}

      {view === 'security-trust' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {SECURITY_TRUST_SECTIONS.map((item) => (
            <article key={item.heading} className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-3">
              <div className="flex items-center gap-2 text-[#10B981]">
                <Lock className="w-4 h-4" />
                <span className="text-xs font-medium">Security Control</span>
              </div>
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">{item.heading}</h2>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">{item.body}</p>
            </article>
          ))}
        </div>
      )}

      {view === 'coming-soon' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {ROADMAP_MILESTONES.map((m) => (
            <article key={m.phase} className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="font-mono text-[#D89060] font-semibold">{m.phase}</span>
                <span className="text-[#10B981] font-medium inline-flex items-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" />
                  {m.statusLabel}
                </span>
              </div>
              <h2 className="font-display text-lg font-semibold text-[#F1F3F5]">{m.title}</h2>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">{m.summary}</p>
            </article>
          ))}
        </div>
      )}

      <div className="pt-4 border-t border-[#222630] flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2 text-xs text-[#8E96A4]">
          <ShieldCheck className="w-4 h-4 text-[#10B981]" />
          <span>Explore unit economics or test synthetic workflows without exposing real credentials.</span>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('calculator')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#181B21] hover:bg-[#222630] border border-[#2C323E] text-xs font-semibold text-[#F1F3F5] cursor-pointer"
          >
            Open Calculator
          </button>
          <button
            type="button"
            onClick={() => onNavigate('trade-in')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            Try Synthetic Trade-In
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
