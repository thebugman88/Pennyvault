import React, { useEffect, useState } from 'react';
import { CheckCircle2, LogOut, ShieldCheck } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { updateUserPreferences } from '../lib/firestoreService';
import { RewardCategory, VALIDATION_LIMITS } from '../lib/validationConstants';
import { AppView } from '../types/pennyvault';

interface ProfileSettingsPageProps {
  onNavigate: (view: AppView) => void;
}

export function ProfileSettingsPage({ onNavigate }: ProfileSettingsPageProps) {
  const { user, profile, isAdmin, signInWithGoogle, signOutUser } = useAuth();
  const [displayName, setDisplayName] = useState(profile?.displayName ?? '');
  const [preferredCategory, setPreferredCategory] = useState<RewardCategory>(
    profile?.preferredRewardCategory ?? 'retail'
  );
  const [emailNotifications, setEmailNotifications] = useState<boolean>(
    profile?.emailNotifications ?? true
  );
  const [saving, setSaving] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (profile) {
      setDisplayName(profile.displayName);
      setPreferredCategory(profile.preferredRewardCategory);
      setEmailNotifications(profile.emailNotifications);
    }
  }, [profile]);

  if (!user) {
    return (
      <div className="max-w-3xl mx-auto px-4 sm:px-6 py-14">
        <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-8 text-center space-y-4">
          <h1 className="font-display text-2xl font-bold text-[#F1F3F5]">
            Account & Settings
          </h1>
          <p className="text-sm text-[#9BA3B0]">
            Sign in with Google to manage your PennyVault profile and reward preferences.
          </p>
          <button
            type="button"
            onClick={() => void signInWithGoogle()}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] text-[#111317] text-sm font-semibold cursor-pointer"
          >
            Sign In with Google
          </button>
        </div>
      </div>
    );
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!user) return;
    setErrorMessage(null);
    setSaveMessage(null);
    setSaving(true);
    try {
      await updateUserPreferences(user.uid, {
        displayName,
        preferredRewardCategory: preferredCategory,
        emailNotifications,
      });
      setSaveMessage('Account preferences saved.');
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : 'Failed to save preferences.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 lg:py-12 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#F1F3F5]">
            Profile & Account Settings
          </h1>
          <p className="text-sm text-[#9BA3B0]">
            Manage your PennyVault identity, notification options, and reward focus.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void signOutUser()}
          className="min-h-[44px] px-4 py-2 rounded-xl bg-[#181B21] hover:bg-[#232730] border border-[#2C323E] text-sm font-medium text-[#E5E7EB] inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
        >
          <LogOut className="w-4 h-4 text-[#D89060]" />
          Sign Out
        </button>
      </div>

      {/* Account Summary */}
      <div className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-full bg-[#242934] border border-[#C87A4B]/60 flex items-center justify-center font-display font-bold text-lg text-[#D89060] shrink-0">
            {(profile?.displayName || user.email || 'P').charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0">
            <p className="font-display font-semibold text-base text-[#F1F3F5] truncate">
              {profile?.displayName ?? user.displayName ?? 'PennyVault Member'}
            </p>
            <p className="text-xs text-[#9BA3B0] truncate">
              {user.email} · {isAdmin ? 'Verified Administrator' : 'Standard Member'}
            </p>
          </div>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={() => onNavigate('admin')}
            className="min-h-[40px] px-4 py-2 rounded-xl bg-[#15241E] hover:bg-[#192D25] border border-[#10B981]/40 text-xs font-semibold text-[#34D399] inline-flex items-center gap-2 self-start sm:self-auto cursor-pointer"
          >
            <ShieldCheck className="w-4 h-4" />
            Open Admin Dashboard
          </button>
        )}
      </div>

      {/* Editable Settings Form */}
      <form
        onSubmit={(e) => void handleSave(e)}
        className="bg-[#181B21] border border-[#262B35] rounded-2xl p-6 space-y-5"
      >
        <div className="space-y-1.5">
          <label htmlFor="profile-display-name" className="block text-xs font-medium text-[#A3ABB8]">
            Display Name
          </label>
          <input
            id="profile-display-name"
            type="text"
            required
            maxLength={VALIDATION_LIMITS.DISPLAY_NAME_MAX}
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111317] border border-[#2C323E] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="profile-reward-category" className="block text-xs font-medium text-[#A3ABB8]">
            Preferred Upcoming Reward Category
          </label>
          <select
            id="profile-reward-category"
            value={preferredCategory}
            onChange={(e) => setPreferredCategory(e.target.value as RewardCategory)}
            className="w-full min-h-[44px] px-3.5 rounded-xl bg-[#111317] border border-[#2C323E] text-sm text-[#F1F3F5] focus:outline-none focus:border-[#C87A4B]"
          >
            <option value="retail">Retail & Everyday Stores</option>
            <option value="dining">Coffee & Dining</option>
            <option value="digital">Apps & Digital Media</option>
            <option value="charity">Community Micro-Grants</option>
          </select>
        </div>

        <label className="flex items-center justify-between gap-4 py-2 cursor-pointer">
          <div>
            <p className="text-sm font-medium text-[#F1F3F5]">Batch Review Notifications</p>
            <p className="text-xs text-[#8E96A4]">
              Receive email updates when future live redemption features launch.
            </p>
          </div>
          <input
            type="checkbox"
            checked={emailNotifications}
            onChange={(e) => setEmailNotifications(e.target.checked)}
            className="w-5 h-5 accent-[#10B981] cursor-pointer"
          />
        </label>

        {errorMessage && (
          <p role="alert" className="text-xs text-[#F87171]">
            {errorMessage}
          </p>
        )}

        {saveMessage && (
          <p role="status" className="text-xs text-[#10B981] inline-flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4" />
            {saveMessage}
          </p>
        )}

        <div className="pt-2">
          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#C87A4B] hover:bg-[#D89060] disabled:opacity-50 text-[#111317] text-sm font-semibold transition-colors cursor-pointer"
          >
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>
    </div>
  );
}
