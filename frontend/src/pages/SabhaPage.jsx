import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { v4 as uuidv4 } from 'uuid';
import { Calendar, MessageCircle, NotebookPen, Users } from 'lucide-react';
import { db } from '../db/dexie.js';
import { enqueueOfflineMutation } from '../db/syncEngine.js';
import { useI18n } from '../i18n/index.jsx';
import { buildSabhaNoteMessage, openWhatsAppText } from '../services/whatsapp.js';

export default function SabhaPage({ user, group }) {
  const { t, lang } = useI18n();
  const isOfficer = user?.role === 'adhyaksha' || user?.role === 'sachiv';

  const notes = useLiveQuery(
    () => db.meeting_notes.orderBy('meeting_date').reverse().toArray(),
    [],
    []
  );

  const [meetingDate, setMeetingDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('');
  const [noteBody, setNoteBody] = useState('');
  const [attendeesCount, setAttendeesCount] = useState('5');
  const [nextMeetingDate, setNextMeetingDate] = useState('');

  const handleSaveNote = async (e) => {
    e.preventDefault();
    if (!title.trim()) return;

    await enqueueOfflineMutation({
      type: 'ADD_MEETING_NOTE',
      groupId: group.id,
      actorId: user.id,
      payload: {
        id: uuidv4(),
        meetingDate,
        title: title.trim(),
        notes: noteBody.trim(),
        attendeesCount: Number(attendeesCount || 0),
        nextMeetingDate: nextMeetingDate || null
      }
    });

    setTitle('');
    setNoteBody('');
    setNextMeetingDate('');
  };

  return (
    <div className="space-y-4">
      <h2 className="text-lg font-bold text-stone-900">{t('sabha.title')}</h2>

      {isOfficer && (
        <form onSubmit={handleSaveNote} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-3">
          <h3 className="text-sm font-bold text-teal-800 flex items-center gap-1.5">
            <NotebookPen className="w-4 h-4" />
            {t('sabha.addNote')}
          </h3>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="block text-[11px] text-stone-500 mb-1">{t('sabha.meetingDate')}</label>
              <input
                type="date"
                required
                value={meetingDate}
                onChange={(e) => setMeetingDate(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-[11px] text-stone-500 mb-1">{t('sabha.attendees')}</label>
              <input
                type="number"
                min="0"
                value={attendeesCount}
                onChange={(e) => setAttendeesCount(e.target.value)}
                className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder={t('sabha.noteTitle')}
            className="w-full rounded-xl border border-stone-300 px-3 py-2.5 text-sm"
          />

          <textarea
            rows={3}
            value={noteBody}
            onChange={(e) => setNoteBody(e.target.value)}
            placeholder={t('sabha.notes')}
            className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
          />

          <div>
            <label className="block text-[11px] text-stone-500 mb-1">{t('sabha.nextDate')}</label>
            <input
              type="date"
              value={nextMeetingDate}
              onChange={(e) => setNextMeetingDate(e.target.value)}
              className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold py-3 text-sm"
          >
            {t('sabha.saveBtn')}
          </button>
        </form>
      )}

      <div className="space-y-3">
        {notes.length === 0 ? (
          <div className="bg-white rounded-2xl border border-stone-200 p-6 text-center text-sm text-stone-500">
            {t('sabha.empty')}
          </div>
        ) : (
          notes.map((note) => (
            <article key={note.id} className="bg-white rounded-2xl border border-stone-200 p-4 space-y-2.5">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-stone-900">{note.title}</h3>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mt-1">
                    <span className="inline-flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {note.meeting_date}
                    </span>
                    <span className="inline-flex items-center gap-1 bg-stone-100 px-2 py-0.5 rounded-full">
                      <Users className="w-3 h-3" />
                      {t('sabha.attendeesBadge', { count: note.attendees_count })}
                    </span>
                  </div>
                </div>
              </div>

              {note.notes && <p className="text-sm text-stone-700 whitespace-pre-line">{note.notes}</p>}

              <div className="flex items-center justify-between pt-1">
                {note.next_meeting_date ? (
                  <span className="text-xs font-medium text-teal-800 bg-teal-50 px-2.5 py-1 rounded-full">
                    {t('sabha.nextMeetingBadge', { date: note.next_meeting_date })}
                  </span>
                ) : (
                  <span />
                )}

                <button
                  type="button"
                  onClick={() => openWhatsAppText(buildSabhaNoteMessage({ lang, group, note }))}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 text-emerald-800 border border-emerald-200 px-3 py-1.5 text-xs font-semibold"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  {t('sabha.shareWa')}
                </button>
              </div>
            </article>
          ))
        )}
      </div>
    </div>
  );
}
