import { motion } from 'framer-motion';
import {
  CalendarClock,
  Globe,
  KeyRound,
  Lock,
  MessageCircleQuestion,
  ShieldBan,
  ShieldCheck,
  Wallet,
} from 'lucide-react';
import { Badge } from '../ui/badge';

const FEATURES = [
  {
    title: 'Budget setting',
    desc: 'Set a clear gift limit and currency so everyone shops comfortably.',
    icon: Wallet,
  },
  {
    title: 'Private wishlists',
    desc: 'Share item ideas, links, and sizes visible only to your drawn Santa.',
    icon: Lock,
  },
  {
    title: 'Off-limits pairs',
    desc: 'Prevent couples, siblings, or managers/reports from drawing each other.',
    icon: ShieldBan,
  },
  {
    title: 'Invite by link or code',
    desc: 'High-entropy codes that the organizer can rotate or revoke anytime.',
    icon: KeyRound,
  },
  {
    title: 'Anonymous giftee Q&A',
    desc: 'Ask your giftee sizing or coffee preferences without spoiling the surprise.',
    icon: MessageCircleQuestion,
  },
  {
    title: 'Countdown to exchange day',
    desc: 'Live countdown timer so nobody misses the shipping deadline.',
    icon: CalendarClock,
  },
  {
    title: 'Across cities & time zones',
    desc: 'Displays each recipient’s city and handles international currencies.',
    icon: Globe,
  },
  {
    title: 'Secure with Cognito login',
    desc: 'JWT-verified API routes and strong password policies out of the box.',
    icon: ShieldCheck,
  },
];

export function FeaturesGrid() {
  return (
    <section id="features" className="mx-auto max-w-6xl px-4 py-20">
      <div className="mb-10 max-w-2xl">
        <Badge variant="gold" className="mb-3">
          Everything You Need
        </Badge>
        <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
          Built for stress-free holiday magic
        </h2>
      </div>

      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {FEATURES.map((f, idx) => {
          const Icon = f.icon;
          return (
            <motion.div
              key={f.title}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.4, delay: idx * 0.05 }}
              whileHover={{ rotateX: 4, rotateY: -4, y: -4 }}
              style={{ transformPerspective: 900 }}
              className="glass-panel rounded-2xl p-5 transition-shadow hover:border-[#F5C542]/50 hover:shadow-glow"
            >
              <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-[#0F5132] text-[#F5C542]">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </div>
              <h3 className="font-display text-lg font-semibold text-white">{f.title}</h3>
              <p className="mt-1.5 text-sm text-slate-300">{f.desc}</p>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
}
