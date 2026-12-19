import { ArrowRight, Gift, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useAppStore } from '../../store/useAppStore';
import { Button } from '../ui/button';
import { Card } from '../ui/card';
import { FAQ } from './FAQ';

export function FinalCTA() {
  const user = useAppStore((s) => s.user);

  return (
    <section id="final-cta" className="mx-auto max-w-5xl px-4 pb-16 pt-20 text-center">
      <Card className="mx-auto max-w-3xl border-amber-300/35 px-6 py-10">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-[#B3202A]">
          <Sparkles className="h-6 w-6 text-[#F5C542]" />
        </div>
        <h2 className="font-display text-3xl font-bold text-white sm:text-4xl">
          Ready to sort your gift exchange?
        </h2>
        <p className="mx-auto mt-3 max-w-lg text-base text-slate-200">
          Set up your group in under a minute, invite friends anywhere in the world, and let Santa
          handle the rest.
        </p>

        <div className="mt-7 flex flex-wrap items-center justify-center gap-4">
          <Link to={user ? '/create' : '/auth'}>
            <Button size="lg" variant="primary">
              <Gift className="h-5 w-5 text-[#F5C542]" />
              Start your Secret Santa
              <ArrowRight className="h-4 w-4" />
            </Button>
          </Link>
          <Link to="/join">
            <Button size="lg" variant="outline">
              Join with a code
            </Button>
          </Link>
        </div>
      </Card>

      <FAQ />

      <footer className="mt-14 border-t border-white/10 pt-6 text-xs text-slate-300">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <span>© 2026 Secret Santa, Sorted — Built with AWS Amplify Gen 2 & Three.js</span>
          <div className="flex gap-4">
            <a href="#how-it-works" className="hover:text-[#F5C542]">
              How it works
            </a>
            <a href="#features" className="hover:text-[#F5C542]">
              Features
            </a>
            <Link to="/auth" className="hover:text-[#F5C542]">
              Sign in
            </Link>
            <Link to="/join" className="hover:text-[#F5C542]">
              Join
            </Link>
          </div>
        </div>
      </footer>
    </section>
  );
}
