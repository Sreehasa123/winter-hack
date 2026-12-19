import { ChevronDown } from 'lucide-react';
import { useState } from 'react';

const FAQ_ITEMS = [
  {
    q: 'Can the organizer see who got whom?',
    a: 'No. Assignments are generated inside AWS Lambda and saved to a KMS-encrypted DynamoDB table that no client—not even the organizer—can read. Everyone only ever sees their own single match.',
  },
  {
    q: 'What if someone drops out?',
    a: 'The organizer marks them as dropped. Our repair algorithm minimally updates only the affected giver (using direct re-routing or the shortest swap chain) without leaking or resetting everyone else’s assignments.',
  },
  {
    q: 'Is it free?',
    a: 'Yes! Secret Santa, Sorted runs on serverless AWS Free Tier services (Amplify Hosting, Cognito, Lambda, and DynamoDB) with a local Demo Mode you can try immediately.',
  },
  {
    q: "What's the budget for?",
    a: 'The organizer sets a fair gift cap (and currency) upfront so friends across different cities spend within the same thoughtful range.',
  },
];

export function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <div id="faq" className="mx-auto mt-12 max-w-3xl text-left">
      <h3 className="mb-4 text-center font-display text-2xl font-bold text-white">
        Frequently Asked Questions
      </h3>
      <div className="space-y-2.5">
        {FAQ_ITEMS.map((item, idx) => {
          const open = openIndex === idx;
          return (
            <div
              key={item.q}
              className="glass-panel overflow-hidden rounded-2xl border border-white/15"
            >
              <button
                type="button"
                aria-expanded={open}
                onClick={() => setOpenIndex(open ? null : idx)}
                className="flex w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-semibold text-white hover:text-[#F5C542]"
              >
                <span>{item.q}</span>
                <ChevronDown
                  className={`h-4 w-4 shrink-0 transition-transform ${open ? 'rotate-180 text-[#F5C542]' : ''}`}
                />
              </button>
              {open && (
                <div className="border-t border-white/10 px-5 py-3.5 text-sm leading-relaxed text-slate-200">
                  {item.a}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
