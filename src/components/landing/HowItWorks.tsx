import { motion } from 'framer-motion';
import { Gift, KeyRound, ListChecks, PlusCircle, Sparkles } from 'lucide-react';
import { Badge } from '../ui/badge';

const STEPS = [
  {
    title: '1. Create',
    desc: 'Pick a budget, exchange date, and optional off-limits pairs in seconds.',
    icon: PlusCircle,
    accent: '#B3202A',
  },
  {
    title: '2. Invite',
    desc: 'Share one private invite link or code with friends in any city.',
    icon: KeyRound,
    accent: '#0F5132',
  },
  {
    title: '3. Wishlist',
    desc: 'Everyone adds gift ideas, sizes, and notes kept private until the draw.',
    icon: ListChecks,
    accent: '#F5C542',
  },
  {
    title: '4. Draw & Reveal',
    desc: 'Run a fair draw and unwrap your match in a festive 3D gift reveal.',
    icon: Sparkles,
    accent: '#1D4ED8',
  },
];

export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="mx-auto flex min-h-[80vh] max-w-6xl flex-col justify-center px-4 py-20"
    >
      <div className="mb-10 max-w-2xl">
        <Badge variant="gold" className="mb-3">
          From Invite to Unwrap
        </Badge>
        <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">How it works</h2>
        <p className="mt-2 text-slate-200">
          Four simple steps — no spreadsheets, no spoiled surprises, no manual hat-drawing.
        </p>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {STEPS.map((step, idx) => {
          const Icon = step.icon;
          return (
            <motion.div
              key={step.title}
              initial={{ opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, delay: idx * 0.1 }}
              className="glass-panel group relative overflow-hidden rounded-2xl p-6"
            >
              {/* Animated Mini Gift Lid Pop on Scroll-In */}
              <motion.div
                initial={{ scale: 0.85, rotate: -6 }}
                whileInView={{ scale: 1, rotate: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.5, delay: idx * 0.12 }}
                className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl border border-white/20 shadow-lg"
                style={{ backgroundColor: step.accent }}
              >
                <Icon
                  className={`h-6 w-6 ${step.accent === '#F5C542' ? 'text-[#0B1B3A]' : 'text-white'}`}
                />
              </motion.div>

              <h3 className="font-display text-xl font-semibold text-white">{step.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-200">{step.desc}</p>

              <Gift
                aria-hidden="true"
                className="absolute -bottom-3 -right-3 h-16 w-16 text-white/5 transition-transform group-hover:scale-110"
              />
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
