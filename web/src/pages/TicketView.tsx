import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { getEvent, getCodeByValue, getBatch } from '../data/queries';
import { TicketCard } from '../components/TicketCard';
import type { CodeRecord, EventRecord } from '../data/types';

/**
 * Public, no-login ticket view for one issued code -- linked to from the
 * on-screen payment confirmation today, and from the future SMS ticket
 * delivery (functions/src/sms.ts) once a provider is wired up. The URL
 * carries eventId + code rather than a bare global code so the lookup stays
 * scoped to one event's own codes subcollection (already public by design
 * for door check-in), instead of needing a platform-wide codes index.
 */
export function TicketView() {
  const { eventId, code } = useParams<{ eventId: string; code: string }>();
  const [event, setEvent] = useState<EventRecord | null>(null);
  const [ticket, setTicket] = useState<CodeRecord | null>(null);
  const [buyerName, setBuyerName] = useState('');
  const [buyerContact, setBuyerContact] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!eventId || !code) return;
    Promise.all([getEvent(eventId), getCodeByValue(eventId, code)])
      .then(async ([e, c]) => {
        setEvent(e);
        setTicket(c);
        if (c) {
          const batch = await getBatch(eventId, c.batchId);
          setBuyerName(batch?.person ?? '');
          setBuyerContact(batch?.contact ?? '');
        }
      })
      .finally(() => setLoading(false));
  }, [eventId, code]);

  if (loading) return <div className="mx-auto max-w-sm px-4 py-16 text-center text-text-dim">Loading ticket...</div>;
  if (!event || !ticket) return <div className="mx-auto max-w-sm px-4 py-16 text-center text-text-dim">Ticket not found.</div>;

  return (
    <div className="mx-auto max-w-sm px-4 py-12">
      <TicketCard event={event} code={ticket} buyerName={buyerName} buyerContact={buyerContact} />
      <p className="mt-4 text-center text-xs text-text-dim">
        {ticket.usedAt
          ? `Already checked in at ${new Date(ticket.usedAt).toLocaleString()}.`
          : 'Show this screen at the door -- no need to print it.'}
      </p>
    </div>
  );
}
