import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { UserPlus } from 'lucide-react';
import { db } from '../db/dexie.js';
import { enqueueOfflineMutation } from '../db/syncEngine.js';
import { useI18n } from '../i18n/index.jsx';

export default function MembersPage({ user, group }) {
  const { t } = useI18n();
  const members = useLiveQuery(() => db.members.toArray(), [], []);

  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState('member');
  const [pin, setPin] = useState('1234');

  const handleAddMember = async (e) => {
    e.preventDefault();
    if (!name.trim() || phone.length < 10) return;

    await enqueueOfflineMutation({
      type: 'ADD_MEMBER',
      groupId: group.id,
      actorId: user.id,
      payload: {
        id: uuidv4(),
        name: name.trim(),
        phone,
        role,
        pin: /^\d{4}$/.test(pin) ? pin : '1234'
      }
    });

    setName('');
    setPhone('');
    setRole('member');
    setPin('1234');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-bold text-stone-900">{t('members.title')}</h2>
        <span className="text-xs font-semibold bg-teal-100 text-teal-800 px-2.5 py-1 rounded-full">
          {t('members.totalMembers')}: {members.length}
        </span>
      </div>

      <form onSubmit={handleAddMember} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
        <h3 className="text-sm font-bold text-teal-800 flex items-center gap-1.5">
          <UserPlus className="w-4 h-4" />
          {t('members.addMember')}
        </h3>
        <input
          type="text"
          required
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder={t('members.name')}
          className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
        />
        <div className="grid grid-cols-2 gap-2">
          <input
            type="tel"
            required
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/\D/g, ''))}
            placeholder={t('members.phone')}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
          <input
            type="text"
            inputMode="numeric"
            maxLength={4}
            value={pin}
            onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 4))}
            placeholder={t('members.initialPin')}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />
        </div>
        <select
          value={role}
          onChange={(e) => setRole(e.target.value)}
          className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm bg-white"
        >
          <option value="member">{t('roles.member')}</option>
          <option value="sachiv">{t('roles.sachiv')}</option>
          <option value="adhyaksha">{t('roles.adhyaksha')}</option>
        </select>
        <button
          type="submit"
          className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold py-3 text-sm"
        >
          {t('members.addBtn')}
        </button>
      </form>

      <div className="space-y-2">
        {members.map((m) => (
          <div key={m.id} className="bg-white rounded-2xl border border-stone-200 p-3.5 flex items-center justify-between">
            <div>
              <div className="font-semibold text-stone-900">{m.name}</div>
              <div className="text-xs text-stone-500">{m.phone}</div>
            </div>
            <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-100 text-stone-700">
              {t(`roles.${m.role}`)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
