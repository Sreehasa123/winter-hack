import { motion } from 'framer-motion';
import { Lock, RefreshCw, ShieldCheck } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';

export function Privacy() {
  return (
    <section
      id="privacy"
      className="mx-auto flex min-h-[80vh] max-w-5xl items-center justify-end px-4 py-20"
    >
      <motion.div
        initial={{ opacity: 0, y: 26 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.55 }}
        className="w-full max-w-2xl"
      >
        <Card>
          <Badge variant="green" className="mb-3">
            <Lock className="h-3.5 w-3.5" /> Zero-Leak Privacy
          </Badge>
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            Late dropout? No spoilers.
          </h2>
          <p className="mt-3 text-base leading-relaxed text-slate-200">
            Life happens. If someone drops out after the draw, the organizer removes them in one
            click. Inside AWS Lambda, our minimal-repair algorithm re-routes <strong>only</strong>{' '}
            the affected giver — everyone else keeps their exact same match, and nobody (not even
            the organizer) ever sees who got whom.
          </p>

          <div className="mt-6 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-emerald-400/30 bg-emerald-500/10 p-3 text-xs text-emerald-100">
              <ShieldCheck className="mb-1.5 h-4 w-4 text-emerald-300" />
              <strong>KMS-Encrypted Table</strong>
              <p className="mt-1 text-slate-300">
                Assignments cannot be queried by any browser client.
              </p>
            </div>
            <div className="rounded-xl border border-amber-300/30 bg-amber-400/10 p-3 text-xs text-amber-100">
              <RefreshCw className="mb-1.5 h-4 w-4 text-amber-300" />
              <strong>Minimal Swap Repair</strong>
              <p className="mt-1 text-slate-300">
                1 change when possible; BFS swap chain if constrained.
              </p>
            </div>
            <div className="rounded-xl border border-white/15 bg-white/5 p-3 text-xs text-slate-100">
              <Lock className="mb-1.5 h-4 w-4 text-sky-300" />
              <strong>Scoped Alerts</strong>
              <p className="mt-1 text-slate-300">
                Only the updated giver receives a refresh notice.
              </p>
            </div>
          </div>
        </Card>
      </motion.div>
    </section>
  );
}
