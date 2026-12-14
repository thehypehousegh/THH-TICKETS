import { Link } from 'react-router-dom';
import { QRCodeSVG } from 'qrcode.react';
import type { EventRecord, CodeRecord } from '../data/types';

// Card-specific formatting -- deliberately separate from utils/codes.ts's
// formatters (used elsewhere for the reservation-message text), since this
// needs its own exact shapes ("Fri 25 Dec 2026", "5:21 PM -- 10:00 PM").
function formatCardDate(dateStr: string): string {
  if (!dateStr) return '';
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
}

function formatCardTime(time: string): string {
  if (!time) return '';
  const [hh, mm] = time.split(':').map(Number);
  const h12 = ((hh + 11) % 12) + 1;
  return `${h12}:${String(mm).padStart(2, '0')} ${hh < 12 ? 'AM' : 'PM'}`;
}

// Cosmetic privacy, not a security boundary -- this card sits behind a
// public, no-login link. Keeps the first part and the last 3 digits visible,
// masks the middle. Leaves anything that doesn't look phone-like (too few
// digits -- e.g. an email address used as a contact) untouched.
function maskContact(contact: string): string {
  const digitCount = (contact.match(/\d/g) || []).length;
  if (digitCount < 7) return contact;
  const tail = contact.slice(-3);
  const head = contact.slice(0, Math.max(0, contact.length - tail.length - 3));
  return `${head}•••${tail}`;
}

export interface TicketCardProps {
  event: EventRecord;
  code: CodeRecord;
  buyerName: string;
  buyerContact: string;
}

export function TicketCard({ event, code, buyerName, buyerContact }: TicketCardProps) {
  const ticketType = event.ticketTypes.find((t) => t.label === code.type);
  const checkedIn = Boolean(code.usedAt);

  return (
    <div className="overflow-hidden rounded-2xl border border-divider bg-surface shadow-xl shadow-black/20">
      <div
        className="relative flex min-h-[160px] items-end justify-between gap-3 p-5 pt-10"
        style={{
          backgroundImage: event.flyerUrl
            ? `linear-gradient(180deg, rgba(10,8,20,0.55), rgba(10,8,20,0.88)), url(${event.flyerUrl})`
            : 'var(--gradient-brand)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <Link
          to={`/e/${event.id}`}
          className="absolute left-5 right-5 top-4 flex items-start gap-1.5 text-sm font-bold uppercase tracking-wide text-white hover:underline"
        >
          {event.name}
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" className="mt-0.5 shrink-0">
            <path strokeLinecap="round" strokeLinejoin="round" d="M7 17 17 7M9 7h8v8" />
          </svg>
        </Link>
        <div className="flex items-center gap-2">
          <svg width="34" height="34" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="shrink-0 text-accent2">
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              d="M3 8a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v2a2 2 0 1 0 0 4v2a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-2a2 2 0 1 0 0-4V8Z"
            />
            <path strokeLinecap="round" strokeDasharray="2 2.5" d="M14 7v10" />
          </svg>
          <div>
            <p className="gradient-brand-text text-2xl font-extrabold leading-none">THH</p>
            <p className="text-sm font-semibold uppercase tracking-wide text-white/80">{code.type}</p>
          </div>
        </div>
        <div className="shrink-0 rounded-lg bg-white p-2">
          <QRCodeSVG value={code.code} size={84} />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-x-4 gap-y-3 p-5 text-sm">
        <Field label="Price" value={ticketType ? `GHS ${ticketType.price.toFixed(2)}` : '--'} />
        <Field label="Ticket Code" value={code.code} mono align="right" />
        <Field label="Venue Name" value={event.venueName} />
        <div className="text-right">
          <p className="text-xs text-text-dim">Status</p>
          <span
            className={`mt-1 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ${
              checkedIn ? 'bg-divider text-text-dim' : 'bg-good/15 text-good'
            }`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${checkedIn ? 'bg-text-dim' : 'bg-good'}`} />
            {checkedIn ? 'CHECKED IN' : 'ACTIVE'}
          </span>
        </div>
        <Field label="Date" value={formatCardDate(event.startDate)} />
        <Field label="Time" value={`${formatCardTime(event.startTime)} -- ${formatCardTime(event.endTime)}`} align="right" />
      </div>

      <div className="relative border-t border-dashed border-divider">
        <div className="absolute -left-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-bg" />
        <div className="absolute -right-3 top-1/2 h-6 w-6 -translate-y-1/2 rounded-full bg-bg" />
      </div>

      <div className="grid grid-cols-2 gap-x-4 p-5 pt-4 text-sm">
        <Field label="Full Name" value={buyerName || '--'} />
        <Field label="Mobile #" value={buyerContact ? maskContact(buyerContact) : '--'} align="right" />
      </div>
    </div>
  );
}

function Field({ label, value, mono, align }: { label: string; value: string; mono?: boolean; align?: 'left' | 'right' }) {
  return (
    <div className={align === 'right' ? 'text-right' : ''}>
      <p className="text-xs text-text-dim">{label}</p>
      <p className={`mt-0.5 font-semibold text-text ${mono ? 'font-mono tracking-wide' : ''}`}>{value}</p>
    </div>
  );
}
