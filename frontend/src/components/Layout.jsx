import { useLiveQuery } from 'dexie-react-hooks';
import { BookOpen, Coins, Home, Landmark, LogOut, MapPin, Users } from 'lucide-react';
import { db } from '../db/dexie.js';
import { formatNum, useI18n } from '../i18n/index.jsx';
import CloudSyncButton from './CloudSyncButton.jsx';
import UmedEmblem from './UmedEmblem.jsx';

export default function Layout({ user, group, activeTab, onTabChange, onLogout, children }) {
  const { t, lang, toggleLanguage } = useI18n();
  const isOfficer = user?.role === 'adhyaksha' || user?.role === 'sachiv';
  const memberCount = useLiveQuery(() => db.members.count(), [], 0);

  const tabs = isOfficer
    ? [
        { id: 'dashboard', label: t('nav.dashboard'), icon: Home },
        { id: 'savings', label: t('nav.savings'), icon: Coins },
        { id: 'loans', label: t('nav.loans'), icon: Landmark },
        { id: 'passbook', label: t('nav.passbook'), icon: BookOpen }
      ]
    : [
        { id: 'dashboard', label: t('nav.dashboard'), icon: Home },
        { id: 'passbook', label: t('nav.passbook'), icon: BookOpen }
      ];

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-24 max-w-lg mx-auto shadow-sm border-x border-slate-200 flex flex-col">
      {/* Deep Peacock Teal Curved Header */}
      <header className="bg-[#0F766E] text-white px-4 pt-4 pb-5 rounded-b-3xl shadow-md sticky top-0 z-20">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <UmedEmblem className="w-11 h-11 shrink-0" />
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B] text-[#0F172A] px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide mb-0.5">
                UMED • महाराष्ट्र शासन
              </span>
              <h1 className="text-sm font-bold truncate leading-tight text-white">
                {t('appSubtitle')}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <CloudSyncButton />
            <button
              type="button"
              onClick={toggleLanguage}
              className="rounded-xl bg-white/15 hover:bg-white/25 active:bg-[#115E59] backdrop-blur-xs border border-white/25 px-2.5 py-1.5 text-xs font-bold transition-all duration-200"
            >
              {t('langToggle')}
            </button>
            <button
              type="button"
              onClick={onLogout}
              title={t('auth.logout')}
              className="rounded-xl bg-white/15 hover:bg-white/25 active:bg-[#115E59] backdrop-blur-xs border border-white/20 p-1.5 text-teal-50 transition-all duration-200"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Group Identity Strip inside/below header */}
        <div className="mt-3.5 bg-white/12 backdrop-blur-md border border-white/20 rounded-2xl px-3.5 py-2.5 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <div className="text-sm font-bold text-white truncate">{group?.name || t('appTitle')}</div>
            <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-teal-100 mt-0.5">
              {group?.village && (
                <span className="inline-flex items-center gap-1">
                  <MapPin className="w-3 h-3 text-[#F59E0B]" />
                  {group.village}
                </span>
              )}
              <span className="inline-flex items-center gap-1">
                <Users className="w-3 h-3 text-[#CCFBF1]" />
                {formatNum(memberCount, lang)} {t('nav.members')}
              </span>
            </div>
          </div>
          <div className="text-right shrink-0">
            <div className="text-xs font-bold text-white">{user?.name}</div>
            <span className="inline-block rounded-full bg-[#CCFBF1] text-[#0F766E] px-2.5 py-0.5 text-[10px] font-extrabold mt-0.5">
              {t(`roles.${user?.role || 'member'}`)}
            </span>
          </div>
        </div>
      </header>

      <main className="flex-1 p-4 space-y-4">{children}</main>

      {/* Persistent Glassmorphism Bottom Navigation Bar */}
      <nav className="fixed bottom-0 left-1/2 -translate-x-1/2 w-full max-w-lg bg-white/85 backdrop-blur-md border-t border-slate-200/80 flex items-center justify-around py-1.5 px-2 z-30 shadow-lg">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active =
            activeTab === tab.id ||
            (tab.id === 'dashboard' && (activeTab === 'sabha' || activeTab === 'members'));
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onTabChange(tab.id)}
              className={`flex-1 flex flex-col items-center justify-center py-2 px-1 min-h-[54px] rounded-2xl mx-0.5 transition-all duration-200 ${
                active
                  ? 'bg-[#CCFBF1] text-[#0F766E] font-bold shadow-2xs'
                  : 'text-[#64748B] font-medium hover:bg-slate-100/70'
              }`}
            >
              <Icon className={`w-5 h-5 mb-0.5 transition-transform duration-200 ${active ? 'scale-110 stroke-[2.4]' : ''}`} />
              <span className="text-[11px] leading-tight text-center">{tab.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
