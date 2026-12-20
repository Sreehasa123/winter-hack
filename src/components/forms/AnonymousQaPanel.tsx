import { Flag, MessageCircleQuestion, Send } from 'lucide-react';
import { useState } from 'react';
import type { GiftQuestionRecord } from '../../../amplify/functions/shared/types';
import { Button } from '../ui/button';
import { Card, CardDescription, CardHeader, CardTitle } from '../ui/card';
import { Input } from '../ui/input';

interface AnonymousQaPanelProps {
  forMyGiftee: GiftQuestionRecord[];
  askedToMe: GiftQuestionRecord[];
  drawCompleted: boolean;
  onAskQuestion: (questionText: string) => Promise<void>;
  onAnswerQuestion: (questionId: string, answerText: string) => Promise<void>;
  onReportQuestion?: (questionId: string) => Promise<void>;
}

export function AnonymousQaPanel({
  forMyGiftee,
  askedToMe,
  drawCompleted,
  onAskQuestion,
  onAnswerQuestion,
  onReportQuestion,
}: AnonymousQaPanelProps) {
  const [newQuestion, setNewQuestion] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const submitQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const q = newQuestion.trim();
    if (!q) return;
    setBusy(true);
    try {
      await onAskQuestion(q);
      setNewQuestion('');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      {/* As Santa -> Ask your giftee */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <MessageCircleQuestion className="h-5 w-5 text-[#F5C542]" />
            Ask Your Giftee Anonymously
          </CardTitle>
          <CardDescription>
            Need a shoe size or favorite snack? Your identity is hidden from your giftee.
          </CardDescription>
        </CardHeader>

        {!drawCompleted ? (
          <p className="text-sm text-slate-300">
            Available once the organizer runs the Secret Santa draw.
          </p>
        ) : (
          <div className="space-y-4">
            <form onSubmit={submitQuestion} className="flex gap-2">
              <Input
                aria-label="Ask an anonymous question"
                placeholder="e.g. Do you prefer pour-over or espresso?"
                value={newQuestion}
                onChange={(e) => setNewQuestion(e.target.value)}
              />
              <Button type="submit" variant="gold" disabled={busy}>
                <Send className="h-4 w-4" /> Ask
              </Button>
            </form>

            {forMyGiftee.length === 0 ? (
              <p className="text-xs text-slate-400">No questions sent to your giftee yet.</p>
            ) : (
              <ul className="space-y-2.5">
                {forMyGiftee.map((q) => (
                  <li
                    key={q.id}
                    className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm"
                  >
                    <div className="font-medium text-amber-200">Q: {q.questionText}</div>
                    <div className="mt-1 text-xs text-slate-200">
                      {q.answerText ? `Reply: ${q.answerText}` : 'Waiting for reply...'}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        )}
      </Card>

      {/* As Giftee -> Reply to your Santa */}
      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Questions From Your Secret Santa</CardTitle>
          <CardDescription>
            Your Santa will see your reply without revealing who they are.
          </CardDescription>
        </CardHeader>

        {askedToMe.length === 0 ? (
          <p className="text-sm text-slate-400">No anonymous questions from your Santa yet.</p>
        ) : (
          <ul className="space-y-3">
            {askedToMe.map((q) => (
              <li key={q.id} className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="font-medium text-white">{q.questionText}</div>
                  {onReportQuestion && !q.reportedAt && (
                    <button
                      type="button"
                      title="Report this message"
                      aria-label="Report this message"
                      onClick={() => onReportQuestion(q.id)}
                      className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-[11px] text-rose-300 hover:bg-rose-500/20"
                    >
                      <Flag className="h-3 w-3" /> Report
                    </button>
                  )}
                </div>
                {q.reportedAt && (
                  <div className="mt-1 text-[11px] text-amber-300">
                    Reported to organizer (sender identity remains hidden).
                  </div>
                )}
                {q.answerText ? (
                  <div className="mt-1.5 text-xs text-emerald-300">Your reply: {q.answerText}</div>
                ) : (
                  <div className="mt-2 flex gap-2">
                    <Input
                      aria-label="Reply to Secret Santa"
                      placeholder="Write a helpful reply..."
                      value={answers[q.id] ?? ''}
                      onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      onClick={async () => {
                        const ans = (answers[q.id] ?? '').trim();
                        if (!ans) return;
                        await onAnswerQuestion(q.id, ans);
                      }}
                    >
                      Reply
                    </Button>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
