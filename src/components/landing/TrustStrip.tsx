import { Cpu, Database, Lock, Rocket } from 'lucide-react';

const TECH_CHIPS = [
  { name: 'AWS Amplify', detail: 'Gen 2 Hosting & CI/CD', icon: Rocket },
  { name: 'Amazon Cognito', detail: 'Verified Auth & JWT', icon: Lock },
  { name: 'AWS Lambda', detail: 'Zero-Leak Draw Engine', icon: Cpu },
  { name: 'Amazon DynamoDB', detail: 'KMS-Encrypted Storage', icon: Database },
];

export function TrustStrip() {
  return (
    <section aria-label="Built on trusted AWS technology" className="mx-auto max-w-5xl px-4 py-10">
      <div className="glass-panel rounded-2xl px-6 py-5">
        <p className="mb-4 text-center text-xs font-semibold uppercase tracking-widest text-amber-300">
          Built on trusted tech
        </p>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {TECH_CHIPS.map((chip) => {
            const Icon = chip.icon;
            return (
              <div
                key={chip.name}
                className="flex items-center gap-3 rounded-xl border border-white/15 bg-[#0B1B3A]/70 px-3.5 py-2.5"
              >
                <Icon className="h-5 w-5 shrink-0 text-[#F5C542]" aria-hidden="true" />
                <div>
                  <div className="text-sm font-semibold text-white">{chip.name}</div>
                  <div className="text-[11px] text-slate-300">{chip.detail}</div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
