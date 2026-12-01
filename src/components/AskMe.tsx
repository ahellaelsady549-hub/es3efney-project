import { useEffect, useMemo, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Loader2, MessagesSquare, Send, Trash2, Plus, Pencil, Check, Search, Mic, MicOff, X } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { toast } from 'sonner';
import { useLanguage } from '@/contexts/LanguageContext';
import { announceAiResponse } from '@/lib/aiResponse';
import { getRegisteredUserName, getSiteCreatorReply } from '@/lib/siteIdentity';
import { AIResponse } from '@/components/AIResponse';

type Msg = { role: 'user' | 'assistant'; content: string; rowId: string; editedAt: string | null };
type Row = { id: string; question: string; answer: string; created_at: string; edited_at: string | null; conversation_id: string | null; conversation_title: string | null };
type Conv = { id: string; title: string; updated: string; rows: Row[] };

interface SpeechResultLike {
  isFinal: boolean;
  length: number;
  [index: number]: { transcript: string };
}

interface SpeechRecognitionEventLike extends Event {
  results: ArrayLike<SpeechResultLike>;
}

interface SpeechRecognitionErrorLike extends Event {
  error: string;
}

interface SpeechRecognitionLike {
  lang: string;
  continuous: boolean;
  interimResults: boolean;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorLike) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

const SUGGESTIONS: Array<{ ar: string; en: string }> = [
  { ar: 'إيه أسباب الصداع المستمر؟', en: 'What causes a persistent headache?' },
  { ar: 'اعملي خطة مذاكرة أسبوعية', en: 'Build me a weekly study plan' },
  { ar: 'أفضل أكل عالي البروتين ورخيص', en: 'Best cheap high-protein foods' },
  { ar: 'اشرح لي فرق الفيروس والبكتيريا', en: 'Explain the difference between viruses and bacteria' },
];

export const AskMe = ({ standalone = false }: { standalone?: boolean }) => {
  const Title = standalone ? 'div' : CardTitle;
  const { user } = useAuth();
  const { L, language } = useLanguage();
  const [rows, setRows] = useState<Row[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [editing, setEditing] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [isListening, setIsListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const voiceBaseInputRef = useRef('');
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!user) return;
    supabase
      .from('ask_me_history')
      .select('id, question, answer, created_at, edited_at, conversation_id, conversation_title')
      .order('created_at', { ascending: true })
      .limit(500)
      .then(({ data, error }) => {
        if (error) toast.error(L('تعذر تحميل المحادثات', 'Could not load conversations'));
        else setRows((data as Row[]) || []);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  const conversations = useMemo<Conv[]>(() => {
    const map = new Map<string, Conv>();
    rows.forEach((r) => {
      const cid = r.conversation_id || r.id;
      const c = map.get(cid) || { id: cid, title: r.conversation_title || r.question.slice(0, 60), updated: r.created_at, rows: [] };
      c.rows.push(r);
      c.updated = r.edited_at || r.created_at;
      if (r.conversation_title) c.title = r.conversation_title;
      map.set(cid, c);
    });
    const q = search.trim().toLowerCase();
    return [...map.values()]
      .filter((c) => !q || c.title.toLowerCase().includes(q) || c.rows.some((r) => r.question.toLowerCase().includes(q) || r.answer.toLowerCase().includes(q)))
      .sort((a, b) => b.updated.localeCompare(a.updated));
  }, [rows, search]);

  const active = conversations.find((c) => c.id === activeId) || null;
  const messages: Msg[] = (active?.rows || rows.filter((r) => (r.conversation_id || r.id) === activeId)).flatMap((r) => [
    { role: 'user' as const, content: r.question, rowId: r.id, editedAt: r.edited_at },
    { role: 'assistant' as const, content: r.answer, rowId: r.id, editedAt: null },
  ]);

  const toggleVoiceInput = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      return;
    }

    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const SpeechRecognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      toast.error(L('الإملاء الصوتي غير مدعوم في المتصفح ده', 'Voice typing is not supported in this browser'));
      return;
    }

    const recognition = new SpeechRecognition();
    recognition.lang = language === 'ar' ? 'ar-EG' : 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    voiceBaseInputRef.current = input.trim();
    recognition.onresult = (event) => {
      const spokenParts: string[] = [];
      for (let index = 0; index < event.results.length; index += 1) {
        const transcript = event.results[index][0]?.transcript.trim();
        if (transcript) spokenParts.push(transcript);
      }
      setInput([voiceBaseInputRef.current, spokenParts.join(' ')].filter(Boolean).join(' '));
    };
    recognition.onerror = (event) => {
      if (event.error !== 'aborted') {
        toast.error(L('تعذر التعرّف على الكلام. تأكد من إذن الميكروفون.', 'Speech recognition failed. Check microphone permission.'));
      }
      recognition.stop();
    };
    recognition.onend = () => {
      if (recognitionRef.current === recognition) recognitionRef.current = null;
      setIsListening(false);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
      setIsListening(true);
    } catch (error) {
      recognitionRef.current = null;
      console.error('Could not start voice typing:', error);
      toast.error(L('تعذر بدء الإملاء الصوتي', 'Could not start voice typing'));
    }
  };

  useEffect(() => () => {
    const recognition = recognitionRef.current;
    if (recognition) {
      recognition.onend = null;
      recognition.onerror = null;
      recognition.onresult = null;
      recognition.stop();
      recognitionRef.current = null;
    }
  }, []);

  const ask = async (question: string) => {
    const q = question.trim();
    if (q.length < 2) return toast.error(L('اكتب سؤالك أولاً', 'Type your question first'));
    if (!user) return;
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      toast.info(L('تم إيقاف الإملاء؛ راجع النص قبل الإرسال', 'Dictation stopped; review the text before sending'));
      return;
    }
    setInput('');
    setLoading(true);
    const targetRow = editingMessageId ? rows.find((row) => row.id === editingMessageId) : undefined;
    const cid = targetRow ? targetRow.conversation_id || targetRow.id : activeId || crypto.randomUUID();
    const title = targetRow?.conversation_title || active?.title || q.slice(0, 60);
    setActiveId(cid);
    try {
      const conversationRows = rows.filter((row) => (row.conversation_id || row.id) === cid);
      const editIndex = targetRow ? conversationRows.findIndex((row) => row.id === targetRow.id) : -1;
      if (targetRow && editIndex < 0) throw new Error(L('تعذر العثور على الرسالة في المحادثة', 'Could not find this message in the conversation'));
      const history = targetRow
        ? conversationRows.slice(0, editIndex).flatMap((row) => [
            { role: 'user' as const, content: row.question },
            { role: 'assistant' as const, content: row.answer },
          ]).slice(-10)
        : messages.slice(-10);
      let creatorReply = getSiteCreatorReply(q);
      if (creatorReply) creatorReply = getSiteCreatorReply(q, await getRegisteredUserName(user)) ?? creatorReply;
      let answer: string;
      if (creatorReply) {
        answer = creatorReply;
      } else {
        const { data, error } = await supabase.functions.invoke('ask-anything', {
          body: { question: q, history, lang: language },
        });
        if (error) throw error;
        if (data?.error) throw new Error(data.error);
        answer = data.answer as string;
      }
      announceAiResponse(answer);
      if (targetRow) {
        const { data: updated, error: updateError } = await supabase.rpc('edit_ask_me_turn', {
          _message_id: targetRow.id,
          _question: q,
          _answer: answer,
        }).single();
        if (updateError) throw updateError;
        if (!updated) throw new Error(L('تعذر حفظ تعديل الرسالة', 'Could not save the message edit'));
        const removedIds = new Set(conversationRows.slice(editIndex + 1).map((row) => row.id));
        setRows((current) => current
          .filter((row) => !removedIds.has(row.id))
          .map((row) => row.id === updated.id ? updated as Row : row));
        setEditingMessageId(null);
        toast.success(L('تم تعديل السؤال وتحديث الرد', 'Question edited and answer updated'));
        setTimeout(() => endRef.current?.scrollIntoView({ block: 'nearest' }), 50);
        return;
      }

      const { data: saved, error: saveErr } = await supabase
        .from('ask_me_history')
        .insert({ user_id: user.id, question: q, answer, conversation_id: cid, conversation_title: title })
        .select('id, question, answer, created_at, edited_at, conversation_id, conversation_title')
        .single();
      if (saveErr || !saved) {
        toast.error(L('تم الرد لكن تعذر الحفظ', 'Answered, but saving failed'));
        setRows((p) => [...p, { id: crypto.randomUUID(), question: q, answer, created_at: new Date().toISOString(), edited_at: null, conversation_id: cid, conversation_title: title }]);
      } else setRows((p) => [...p, saved as Row]);
      setTimeout(() => endRef.current?.scrollIntoView({ block: 'nearest' }), 50);
    } catch (error) {
      console.error('Could not send or edit AI conversation turn:', error);
      setInput(q);
      toast.error(L('الخدمة مش متاحة دلوقتي، جرّب تاني بعد شوية', 'The service is unavailable right now, please try again shortly'));
    } finally {
      setLoading(false);
    }
  };

  const rename = async (cid: string) => {
    const t = editTitle.trim().slice(0, 80);
    setEditing(null);
    if (!t) return;
    const { error } = await supabase.from('ask_me_history').update({ conversation_title: t }).eq('conversation_id', cid);
    if (error) return toast.error(L('تعذر تغيير الاسم', 'Could not rename'));
    setRows((p) => p.map((r) => ((r.conversation_id || r.id) === cid ? { ...r, conversation_title: t } : r)));
  };

  const remove = async (cid: string) => {
    const { error } = await supabase.from('ask_me_history').delete().eq('conversation_id', cid);
    if (error) return toast.error(L('تعذر الحذف', 'Could not delete'));
    setRows((p) => p.filter((r) => (r.conversation_id || r.id) !== cid));
    if (activeId === cid) setActiveId(null);
  };

  return (
    <Card id="ask-me" className={standalone ? 'ask-me-page border-0 bg-transparent shadow-none' : 'mt-10'}>
      <CardHeader>
        <Title className="flex items-center gap-2 text-xl">
          <MessagesSquare className="h-5 w-5 text-primary" />
          {standalone ? <h1 className="text-2xl font-bold sm:text-3xl">{L('اسألني', 'Ask me')}</h1> : L('اسألني', 'Ask me')}
        </Title>
        <p className="text-xs text-muted-foreground sm:text-sm">
          {L('كل محادثة بتتحفظ لوحدها — تقدر ترجع لها، تغيّر اسمها أو تدوّر فيها.', 'Each conversation is saved separately — reopen, rename or search it anytime.')}
        </p>
      </CardHeader>
      <CardContent className="grid min-w-0 gap-3 px-3 pb-4 sm:gap-4 sm:px-6 sm:pb-6 md:grid-cols-[240px_minmax(0,1fr)]">
        <aside className="min-w-0 space-y-2 rounded-lg border border-border p-2">
          <Button className="w-full gap-2" size="sm" onClick={() => { setActiveId(null); setEditingMessageId(null); setInput(''); }}>
            <Plus className="h-4 w-4" />{L('محادثة جديدة', 'New conversation')}
          </Button>
          <div className="relative">
            <Search className="absolute start-2 top-2.5 h-4 w-4 text-muted-foreground" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={L('بحث...', 'Search...')} className="ps-8" aria-label={L('بحث في المحادثات', 'Search conversations')} />
          </div>
          <ul className="max-h-36 space-y-1 overflow-y-auto sm:max-h-[360px]">
            {conversations.length === 0 && <li className="py-4 text-center text-xs text-muted-foreground">{L('لا توجد محادثات', 'No conversations')}</li>}
            {conversations.map((c) => (
              <li key={c.id} className={`group flex min-w-0 items-center gap-1 rounded-md px-2 py-1 text-sm ${c.id === activeId ? 'bg-accent text-accent-foreground' : 'hover:bg-muted'}`}>
                {editing === c.id ? (
                  <>
                    <Input autoFocus value={editTitle} onChange={(e) => setEditTitle(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && rename(c.id)} className="h-7" />
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => rename(c.id)} aria-label={L('حفظ', 'Save')}><Check className="h-4 w-4" /></Button>
                  </>
                ) : (
                  <>
                    <button className="flex-1 truncate text-start" onClick={() => { setActiveId(c.id); setEditingMessageId(null); setInput(''); }}>{c.title}</button>
                    <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditing(c.id); setEditTitle(c.title); }} aria-label={L('تغيير الاسم', 'Rename')}><Pencil className="h-3.5 w-3.5" /></Button>
                    <Button size="icon" variant="ghost" className="h-7 w-7 text-destructive" onClick={() => remove(c.id)} aria-label={L('حذف', 'Delete')}><Trash2 className="h-3.5 w-3.5" /></Button>
                  </>
                )}
              </li>
            ))}
          </ul>
        </aside>

        <section className="min-w-0 space-y-3 sm:space-y-4">
          {messages.length === 0 ? (
            <div className="motion-stagger grid grid-cols-1 gap-2 sm:grid-cols-2">
              {SUGGESTIONS.map((s) => (
                <Button key={s.en} variant="outline" size="sm" className="h-auto min-h-12 whitespace-normal text-start" onClick={() => ask(L(s.ar, s.en))} disabled={loading}>
                  {L(s.ar, s.en)}
                </Button>
              ))}
            </div>
          ) : (
            <div aria-live="polite" aria-busy={loading} className="max-h-[48dvh] space-y-3 overflow-y-auto rounded-lg border border-border p-3 sm:max-h-[460px]">
              {messages.map((m, i) => (
                <div key={i} className={`motion-message break-words ${m.role === 'user' ? 'text-end' : 'text-start'}`}>
                  {m.role === 'user'
                    ? <div className="inline-flex max-w-full items-end gap-1">
                        <div className="max-w-[90%] whitespace-pre-wrap rounded-2xl bg-primary px-4 py-2 text-start text-sm text-primary-foreground">
                          {m.content}
                          {m.editedAt && <span className="ms-2 text-[10px] opacity-70">{L('تم التعديل', 'edited')}</span>}
                        </div>
                        <Button
                          type="button"
                          size="icon"
                          variant="ghost"
                          className="h-7 w-7 shrink-0"
                          disabled={loading}
                          onClick={() => { setEditingMessageId(m.rowId); setInput(m.content); }}
                          aria-label={L('تعديل الرسالة', 'Edit message')}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    : <AIResponse content={m.content} className="inline-block max-w-full text-sm leading-relaxed text-foreground" />}
                </div>
              ))}
              <div ref={endRef} />
            </div>
          )}
          {editingMessageId && (
            <div className="flex items-center justify-between gap-2 rounded-lg border-s-2 border-primary bg-muted/60 px-3 py-2 text-sm">
              <span className="font-medium">{L('تعديل السؤال — سيتم تحديث الرد وحذف الردود اللاحقة في المحادثة', 'Editing this question will regenerate its answer and remove later turns')}</span>
              <Button
                type="button"
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0"
                onClick={() => { setEditingMessageId(null); setInput(''); }}
                aria-label={L('إلغاء التعديل', 'Cancel editing')}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          )}
          {loading && (
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />{L('جاري التفكير...', 'Thinking...')}
            </div>
          )}
          <div className="flex flex-col gap-2 sm:flex-row">
            <Textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); ask(input); } }}
              placeholder={L('اكتب أي سؤال...', 'Type any question...')}
              rows={2}
              className="min-w-0 flex-1 resize-none"
              disabled={loading}
            />
            <Button
              type="button"
              onClick={toggleVoiceInput}
              disabled={loading}
              variant={isListening ? 'destructive' : 'outline'}
              className="w-full gap-2 sm:w-auto sm:self-end"
              aria-label={isListening ? L('إيقاف الإملاء الصوتي', 'Stop voice typing') : L('إملاء السؤال بالصوت', 'Dictate question')}
            >
              {isListening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              {isListening ? L('إيقاف الإملاء', 'Stop dictation') : L('تحدث', 'Speak')}
            </Button>
            <Button onClick={() => ask(input)} disabled={loading || isListening} className="w-full gap-2 sm:w-auto sm:self-end">
              <Send className="h-4 w-4" />{editingMessageId ? L('حفظ التعديل', 'Save edit') : L('إرسال', 'Send')}
            </Button>
          </div>
        </section>
      </CardContent>
    </Card>
  );
};
