import React, { useState } from 'react';
import { ChevronDown, ChevronUp, LifeBuoy, PhoneCall, ShieldCheck } from 'lucide-react';
import { useReServe } from '../context/ReServeContext';
import { ReServeAIAssistant } from '../components/shared/ReServeAIAssistant';

const FAQS = [
  {
    q: 'How does the Rescue Continuity Engine handle last-minute NGO cancellations?',
    a: 'If a primary NGO cancels or reaches capacity, ReServe immediately identifies the closest verified backup NGO with open plate demand, re-assigns the active runner, and updates pickup/dropoff routes within seconds to avoid spoilage.',
  },
  {
    q: 'What are the food safety and edibility deadline guidelines?',
    a: 'Hot cooked meals must be held above 60°C and chilled meals between 2–6°C. Donors must declare preparation time, allergens, and a strict edibility window. NGOs inspect temperature and packaging integrity upon arrival before confirming acceptance.',
  },
  {
    q: 'How does the Buyer 15-order late-night Free Delivery reward work?',
    a: 'Every completed order containing a Late-Night Rescue offer increments your Late-Night Purchase Counter. Once you reach 15 late-night orders, Free Delivery (₹0 delivery fee) automatically unlocks and applies at checkout.',
  },
  {
    q: 'Can I access multiple role dashboards with one account?',
    a: 'For operational safety and audit compliance, each ReServe account is bound to a single registered role (Donor, NGO Partner, Delivery Partner, or Buyer). Sign out and log in with another role account to switch workspaces.',
  },
];

export function HelpSupportPage() {
  const { showToast } = useReServe();
  const [openIdx, setOpenIdx] = useState<number | null>(0);
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !message.trim()) return;
    showToast('Support ticket submitted. Our rescue operations desk responds within 15 minutes.');
    setSubject('');
    setMessage('');
  };

  return (
    <div className="space-y-5">
      <div>
        <h1 className="font-display font-bold text-2xl text-slate-900 dark:text-white">
          Help &amp; Support Center
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400 mt-0.5">
          Food safety standards, rescue operations assistance, and live AI voice support.
        </p>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-8 space-y-5">
          {/* Emergency Dispatch Strip */}
          <div className="reserve-card rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  24/7 Urgent Rescue Desk
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Large banquet surplus or urgent reroute: <span className="font-mono-num">+91 80 4120 8899</span>
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-400 flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  FSSAI &amp; Cold-Chain Compliance
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  Every donation tracks preparation time, allergens, and handover OTP.
                </p>
              </div>
            </div>
          </div>

          {/* FAQ Accordion */}
          <div className="reserve-card rounded-2xl p-5 space-y-3">
            <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h2>
            <div className="space-y-2">
              {FAQS.map((faq, idx) => {
                const open = openIdx === idx;
                return (
                  <div
                    key={faq.q}
                    className="rounded-xl border border-[#E5EFE9] dark:border-slate-800 overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenIdx(open ? null : idx)}
                      className="w-full px-4 py-3 text-left flex items-center justify-between gap-3 text-sm font-semibold text-slate-900 dark:text-white cursor-pointer"
                    >
                      <span>{faq.q}</span>
                      {open ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                      )}
                    </button>
                    {open && (
                      <div className="px-4 pb-3.5 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {faq.a}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Contact Support Form */}
          <form onSubmit={handleSubmit} className="reserve-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center gap-2">
              <LifeBuoy className="w-5 h-5 text-emerald-700" />
              <h2 className="font-display font-bold text-base text-slate-900 dark:text-white">
                Contact Operations Support
              </h2>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Subject
              </label>
              <input
                type="text"
                required
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder="e.g. Runner reroute assistance for DON-4821"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300 mb-1">
                Details
              </label>
              <textarea
                rows={3}
                required
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder="Describe your rescue batch, delivery ID, or account question..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900 text-sm"
              />
            </div>
            <button
              type="submit"
              className="px-5 py-2.5 rounded-xl reserve-accent-strong-bg text-white text-sm font-semibold hover:opacity-95 cursor-pointer"
            >
              Submit Support Ticket
            </button>
          </form>
        </div>

        <div className="xl:col-span-4">
          <ReServeAIAssistant />
        </div>
      </div>
    </div>
  );
}
