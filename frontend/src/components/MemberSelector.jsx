import { useState } from 'react';
import { Check, ChevronDown, User } from 'lucide-react';

export default function MemberSelector({ members, value, onChange, placeholder }) {
  const [open, setOpen] = useState(false);
  const selected = members.find((m) => m.id === value);

  return (
    <div className="relative w-full">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        className={`w-full flex items-center justify-between gap-2 rounded-xl border px-3.5 py-3 text-sm text-left transition-all duration-150 ${
          open
            ? 'border-[#0F766E] ring-2 ring-[#CCFBF1] bg-white'
            : 'border-slate-300 bg-white hover:border-[#0F766E]'
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <span className="w-7 h-7 rounded-lg bg-[#CCFBF1] text-[#0F766E] flex items-center justify-center shrink-0">
            <User className="w-4 h-4" />
          </span>
          <div className="min-w-0">
            {selected ? (
              <div className="font-bold text-[#0F172A] truncate">
                {selected.name}{' '}
                <span className="text-xs font-medium text-[#64748B]">({selected.phone})</span>
              </div>
            ) : (
              <span className="text-[#64748B] font-medium">{placeholder}</span>
            )}
          </div>
        </div>
        <ChevronDown
          className={`w-4 h-4 text-[#64748B] shrink-0 transition-transform duration-200 ${open ? 'rotate-180 text-[#0F766E]' : ''}`}
        />
      </button>

      {open && (
        <div className="mt-1.5 w-full rounded-2xl bg-white border border-slate-200 shadow-xl max-h-48 overflow-y-auto divide-y divide-slate-100 z-30">
          {members.length === 0 ? (
            <div className="px-4 py-3 text-xs text-[#64748B]">{placeholder}</div>
          ) : (
            members.map((m) => {
              const isSelected = m.id === value;
              return (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    onChange(m.id);
                    setOpen(false);
                  }}
                  className={`w-full flex items-center justify-between px-3.5 py-2.5 text-left text-sm transition-colors ${
                    isSelected ? 'bg-[#CCFBF1]/60 text-[#0F766E]' : 'hover:bg-[#F8FAFC] text-[#0F172A]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{m.name}</div>
                    <div className="text-[11px] text-[#64748B]">{m.phone}</div>
                  </div>
                  {isSelected && <Check className="w-4 h-4 text-[#0F766E] shrink-0" />}
                </button>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
