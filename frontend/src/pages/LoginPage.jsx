import { useState } from 'react';
import { Smartphone } from 'lucide-react';
import { useI18n } from '../i18n/index.jsx';
import UmedEmblem from '../components/UmedEmblem.jsx';
import { apiRequest } from '../services/api.js';
import { saveOfflineCredential, verifyOfflineCredential } from '../services/offlineAuth.js';
import { applySnapshotToDexie } from '../db/syncEngine.js';
import { setMeta } from '../db/dexie.js';

export default function LoginPage({ onAuthenticated }) {
  const { t, toggleLanguage } = useI18n();
  const [mode, setMode] = useState('login'); // 'login' | 'register'
  const [phone, setPhone] = useState('9876543210');
  const [pin, setPin] = useState('1234');
  const [groupName, setGroupName] = useState('');
  const [village, setVillage] = useState('');
  const [monthlySavingAmount, setMonthlySavingAmount] = useState('500');
  const [defaultInterestRate, setDefaultInterestRate] = useState('2');
  const [adhyakshaName, setAdhyakshaName] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const finishAuth = async ({ token, member, group, rawPin }) => {
    await setMeta('authToken', token);
    await setMeta('currentUser', member);
    await setMeta('currentGroup', group);
    await saveOfflineCredential({ phone: member.phone, pin: rawPin, token, member, group });

    if (navigator.onLine) {
      try {
        const snapshot = await apiRequest('/sync/pull', { token });
        await applySnapshotToDexie(snapshot);
      } catch {
        // Offline or initial pull deferred
      }
    }
    onAuthenticated({ token, member, group });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      if (navigator.onLine) {
        const res = await apiRequest('/auth/login', {
          method: 'POST',
          body: { phone, pin }
        });
        await finishAuth({ ...res, rawPin: pin });
      } else {
        const offline = await verifyOfflineCredential(phone, pin);
        if (!offline) {
          throw new Error('Offline login failed. Connect to internet for first-time login.');
        }
        await setMeta('authToken', offline.token);
        await setMeta('currentUser', offline.member);
        await setMeta('currentGroup', offline.group);
        onAuthenticated(offline);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiRequest('/auth/register-group', {
        method: 'POST',
        body: {
          groupName,
          village,
          monthlySavingAmount: Number(monthlySavingAmount),
          defaultInterestRate: Number(defaultInterestRate),
          adhyakshaName,
          phone,
          pin
        }
      });
      await finishAuth({ ...res, rawPin: pin });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#0F766E] via-[#115E59] to-[#0F172A] flex flex-col justify-center p-4 max-w-lg mx-auto">
      <div className="flex items-center justify-between mb-4">
        <span className="inline-flex items-center gap-1 rounded-full bg-[#F59E0B] text-[#0F172A] px-3 py-1 text-xs font-extrabold tracking-wide">
          UMED • महाराष्ट्र शासन
        </span>
        <button
          type="button"
          onClick={toggleLanguage}
          className="rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-white px-4 py-1.5 text-sm font-semibold backdrop-blur-md transition-all"
        >
          {t('langToggle')}
        </button>
      </div>

      <div className="bg-white rounded-3xl p-6 shadow-2xl border border-slate-200 space-y-5">
        <div className="text-center space-y-1.5">
          <div className="mx-auto flex items-center justify-center mb-1">
            <UmedEmblem className="w-16 h-16" />
          </div>
          <h1 className="text-2xl font-extrabold text-[#0F172A]">{t('appTitle')}</h1>
          <p className="text-xs font-semibold text-[#0F766E] bg-[#CCFBF1] rounded-full py-1 px-3 inline-block">
            {t('appSubtitle')}
          </p>
        </div>

        <div className="grid grid-cols-2 bg-[#F8FAFC] p-1 rounded-xl border border-slate-200">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2.5 rounded-lg text-sm font-bold transition-all duration-200 ${
              mode === 'login' ? 'bg-[#CCFBF1] text-[#0F766E] shadow-2xs' : 'text-[#64748B]'
            }`}
          >
            {t('auth.loginTab')}
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2.5 rounded-lg text-sm font-bold transition-all duration-200 ${
              mode === 'register' ? 'bg-[#CCFBF1] text-[#0F766E] shadow-2xs' : 'text-[#64748B]'
            }`}
          >
            {t('auth.registerTab')}
          </button>
        </div>

        {error && (
          <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-700">
            {error}
          </div>
        )}

        {mode === 'login' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">{t('auth.phoneLabel')}</label>
              <div className="relative">
                <Smartphone className="w-4 h-4 text-stone-400 absolute left-3.5 top-3.5" />
                <input
                  type="tel"
                  required
                  maxLength={10}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                  className="w-full rounded-xl border border-stone-300 pl-10 pr-4 py-3 text-base focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                  placeholder="9876543210"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-700 mb-1">{t('auth.pinLabel')}</label>
              <input
                type="password"
                inputMode="numeric"
                required
                maxLength={4}
                pattern="\d{4}"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                className="w-full rounded-xl border border-stone-300 px-4 py-3 text-center text-2xl tracking-[0.6em] font-bold focus:outline-hidden focus:ring-2 focus:ring-teal-600"
                placeholder="••••"
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white font-bold py-3.5 text-base shadow-md transition-all active:scale-[0.99] disabled:opacity-60"
            >
              {loading ? '...' : t('auth.loginBtn')}
            </button>

            <p className="text-xs text-center text-stone-500 bg-stone-50 rounded-xl p-2.5">
              {t('auth.demoHint')}
            </p>
            <p className="text-[11px] text-center text-stone-400">{t('auth.offlineNotice')}</p>
          </form>
        ) : (
          <form onSubmit={handleRegister} className="space-y-3">
            <input
              type="text"
              required
              value={groupName}
              onChange={(e) => setGroupName(e.target.value)}
              placeholder={t('auth.groupName')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
            <input
              type="text"
              value={village}
              onChange={(e) => setVillage(e.target.value)}
              placeholder={t('auth.village')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                required
                value={monthlySavingAmount}
                onChange={(e) => setMonthlySavingAmount(e.target.value)}
                placeholder={t('auth.monthlySaving')}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="number"
                step="0.5"
                required
                value={defaultInterestRate}
                onChange={(e) => setDefaultInterestRate(e.target.value)}
                placeholder={t('auth.interestRate')}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <input
              type="text"
              required
              value={adhyakshaName}
              onChange={(e) => setAdhyakshaName(e.target.value)}
              placeholder={t('auth.adhyakshaName')}
              className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="tel"
                required
                maxLength={10}
                value={phone}
                onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
                placeholder={t('auth.phoneLabel')}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
              <input
                type="password"
                inputMode="numeric"
                required
                maxLength={4}
                pattern="\d{4}"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
                placeholder={t('auth.pinLabel')}
                className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="w-full rounded-xl bg-[#0F766E] hover:bg-[#115E59] active:bg-[#115E59] text-white font-bold py-3.5 text-base shadow-md transition-all"
            >
              {loading ? '...' : t('auth.createGroupBtn')}
            </button>
          </form>
        )}
      </div>
    </div>
  );
}
