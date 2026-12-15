import { ArrowRight, Calculator, Coins, Layers, ShieldCheck } from 'lucide-react';
import { AppView } from '../types/pennyvault';

interface LandingPageProps {
  onNavigate: (view: AppView) => void;
}

export function LandingPage({ onNavigate }: LandingPageProps) {
  const tiers = [
    {
      range: '1–4 eligible cards',
      rate: '70%',
      retained: '30% platform share',
      detail: 'Ideal for clearing single stray balances left in a wallet or desk drawer.',
      highlight: false,
    },
    {
      range: '5–9 eligible cards',
      rate: '75%',
      retained: '25% platform share',
      detail: 'Combine multiple micro-balance cards in one submission for higher yield.',
      highlight: false,
    },
    {
      range: '10+ eligible cards',
      rate: '80%',
      retained: '20% platform share',
      detail: 'Maximum recovery tier for bulk cleanouts across household cards.',
      highlight: true,
    },
  ];

  const workflowSteps = [
    {
      number: '01.',
      title: 'Gather micro-balances of $2.00 or less',
      body: 'Most gift cards are discarded once their balance drops below $2.00. PennyVault focuses exclusively on rescuing these leftover cents.',
    },
    {
      number: '02.',
      title: 'Submit individually or bundle in bulk',
      body: 'In this initial foundation phase, test individual and bulk workflows using synthetic cards up to $2.00 per card without exposing real credentials.',
    },
    {
      number: '03.',
      title: 'Accumulate Penny Points toward digital rewards',
      body: 'Every 100 Penny Points equals $1.00 in future digital reward value, giving small remnants real combined purchasing power.',
    },
  ];

  return (
    <div className="w-full">
      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-8 pb-12 lg:pt-14 lg:pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
          <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
            <div className="space-y-5">
              <p className="text-xs sm:text-sm font-medium text-[#D89060] tracking-wide">
                Micro-Balance Recovery Platform · Foundation Preview
              </p>
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[#F1F3F5] leading-[1.1] text-balance">
                Every Penny Deserves a Second Chance.
              </h1>
              <p className="text-base sm:text-lg text-[#A3ABB8] leading-relaxed max-w-xl">
                Stop discarding unused gift card balances of $2.00 or less. PennyVault is a
                micro-balance gift card recovery platform that turns small gift card balances into
                Penny Points for future gift card rewards.
              </p>
            </div>

            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3 sm:gap-4">
              <button
                type="button"
                onClick={() => onNavigate('trade-in')}
                className="w-full sm:w-auto min-h-[48px] px-6 py-3 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] font-semibold text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Try Synthetic Trade-In
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('calculator')}
                className="w-full sm:w-auto min-h-[48px] px-5 py-3 rounded-xl bg-[#181B21] hover:bg-[#20242C] border border-[#2C323E] text-[#E5E7EB] font-medium text-sm sm:text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Calculator className="w-4 h-4 text-[#10B981]" />
                Estimate Payout
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[260px] sm:min-h-[340px] rounded-2xl overflow-hidden border border-[#2A2F3A] bg-[#181B21]">
              <img
                src="/src/assets/images/hero_penny_vault_1797296923085.jpg"
                alt="PennyVault copper and dark charcoal steel vault representing secure micro-balance gift card recycling"
                referrerPolicy="no-referrer"
                className="w-full h-full lg:h-full object-cover"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#111317]/95 via-[#111317]/50 to-transparent"
              />
              <div className="absolute bottom-0 left-0 right-0 p-5 sm:p-6 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="text-xs text-[#A3ABB8]">Standard Exchange Rate</p>
                  <p className="font-mono text-lg sm:text-xl font-semibold text-[#F1F3F5] tabular-nums">
                    100 Penny Points = $1.00
                  </p>
                </div>
                <p className="text-xs text-[#34D399] font-medium">
                  Eligible balances: $0.01 – $2.00
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Full-Width Key Economics Strip */}
        <div className="mt-8 grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-[#181B21] border border-[#262B35] rounded-xl p-4 sm:p-5">
            <p className="text-xs text-[#8E96A4]">Maximum Card Balance</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-[#F1F3F5] tabular-nums">
              $2.00
            </p>
          </div>
          <div className="bg-[#181B21] border border-[#262B35] rounded-xl p-4 sm:p-5">
            <p className="text-xs text-[#8E96A4]">Recovery Payout Range</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-[#D89060] tabular-nums">
              70% – 80%
            </p>
          </div>
          <div className="bg-[#181B21] border border-[#262B35] rounded-xl p-4 sm:p-5">
            <p className="text-xs text-[#8E96A4]">Point Valuation</p>
            <p className="mt-1 font-mono text-xl sm:text-2xl font-semibold text-[#10B981] tabular-nums">
              100 pts / $1
            </p>
          </div>
          <div className="bg-[#181B21] border border-[#262B35] rounded-xl p-4 sm:p-5">
            <p className="text-xs text-[#8E96A4]">Development Mode</p>
            <p className="mt-1 font-display text-lg sm:text-xl font-semibold text-[#F1F3F5]">
              Synthetic Cards
            </p>
          </div>
        </div>
      </section>

      {/* Business Model Tiers */}
      <section className="border-t border-[#20242D] bg-[#14171C] py-12 lg:py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
              Tiered Recovery for Individual & Bulk Gift Card Trade-Ins
            </h2>
            <p className="text-sm sm:text-base text-[#9BA3B0]">
              Bundling leftover gift card balances reduces processing overhead, allowing PennyVault
              to pass higher recovery rates back to members while retaining the remainder before
              operating expenses.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {tiers.map((tier) => (
              <div
                key={tier.range}
                className={`rounded-2xl p-6 border transition-colors ${
                  tier.highlight
                    ? 'bg-[#1A1E26] border-[#C87A4B]/70'
                    : 'bg-[#181B21] border-[#262B35]'
                }`}
              >
                <p className="text-xs font-medium text-[#D89060]">{tier.range}</p>
                <div className="mt-3 flex items-baseline gap-2">
                  <span className="font-mono text-4xl font-bold text-[#F1F3F5] tabular-nums">
                    {tier.rate}
                  </span>
                  <span className="text-sm text-[#9BA3B0]">recovered to user</span>
                </div>
                <p className="mt-1 text-xs font-mono text-[#10B981] tabular-nums">
                  {tier.retained}
                </p>
                <p className="mt-4 text-sm text-[#A3ABB8] leading-relaxed">{tier.detail}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How PennyVault Works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-16 space-y-10">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
              Responsible Gift Card Recycling Workflow
            </h2>
            <p className="text-sm sm:text-base text-[#9BA3B0]">
              Built incrementally with transparent unit economics, synthetic sandbox testing, and
              protected account records.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('rewards')}
            className="text-sm font-semibold text-[#D89060] hover:text-[#E5A77B] inline-flex items-center gap-1.5 self-start md:self-auto"
          >
            Preview upcoming rewards
            <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {workflowSteps.map((step) => (
            <div
              key={step.number}
              className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-3"
            >
              <p className="font-mono text-sm font-semibold text-[#D89060]">{step.number}</p>
              <h3 className="font-display text-lg font-semibold text-[#F1F3F5]">
                {step.title}
              </h3>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">{step.body}</p>
            </div>
          ))}
        </div>

        {/* Foundation Guardrails Card */}
        <div className="bg-[#161920] border border-[#282D38] rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="flex items-start gap-4 max-w-2xl">
            <ShieldCheck className="w-6 h-6 text-[#10B981] shrink-0 mt-0.5" />
            <div className="space-y-1.5">
              <h3 className="font-display text-base sm:text-lg font-semibold text-[#F1F3F5]">
                Initial Foundation Guardrails
              </h3>
              <p className="text-sm text-[#9BA3B0] leading-relaxed">
                During this initial build phase, PennyVault accepts synthetic test cards only. We do
                not collect real gift card numbers, process live payments, verify real balances, or
                issue live redemptions yet.
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#20242D] hover:bg-[#282D38] border border-[#323846] text-sm font-medium text-[#F1F3F5] inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Layers className="w-4 h-4 text-[#D89060]" />
              Open Dashboard
            </button>
            <button
              type="button"
              onClick={() => onNavigate('trade-in')}
              className="min-h-[44px] px-5 py-2.5 rounded-xl bg-[#10B981] hover:bg-[#34D399] text-[#0D1114] text-sm font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Coins className="w-4 h-4" />
              Test Trade-In
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
