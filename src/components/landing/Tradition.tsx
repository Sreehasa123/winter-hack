import { motion } from 'framer-motion';
import { Globe2, HeartHandshake } from 'lucide-react';
import { Badge } from '../ui/badge';
import { Card } from '../ui/card';

export function Tradition() {
  return (
    <section id="tradition" className="mx-auto flex min-h-[75vh] max-w-5xl items-center px-4 py-20">
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, amount: 0.3 }}
        transition={{ duration: 0.6 }}
        className="w-full"
      >
        <Card className="max-w-2xl">
          <Badge variant="green" className="mb-3">
            <HeartHandshake className="h-3.5 w-3.5" /> The Tradition
          </Badge>
          <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
            What is Secret Santa?
          </h2>
          <p className="mt-4 text-base leading-relaxed text-slate-200">
            Everyone in your group draws one secret name, chooses a thoughtful gift within a shared
            budget, and keeps the giver a mystery until gift-opening day. Whether your crew is
            around one tree or spread across time zones, every person gets the joy of giving and a
            genuine surprise.
          </p>

          <div className="mt-5 flex items-start gap-3 rounded-2xl border border-amber-300/25 bg-[#0B1B3A]/70 p-4 text-sm text-slate-200">
            <Globe2 className="mt-0.5 h-5 w-5 shrink-0 text-[#F5C542]" aria-hidden="true" />
            <p>
              A beloved holiday custom around the world — known as{' '}
              <strong className="text-amber-200">Kris Kringle</strong> in Australia and New Zealand,{' '}
              <strong className="text-amber-200">Amigo Secreto</strong> across Latin America, and{' '}
              <strong className="text-amber-200">Wichteln</strong> in Germany.
            </p>
          </div>
        </Card>
      </motion.div>
    </section>
  );
}
