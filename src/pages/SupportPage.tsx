import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { LifeBuoy, Loader2, MessageSquare, Send, XCircle } from 'lucide-react';
import { toast } from 'sonner';
import { Header } from '@/components/Header';
import { Footer } from '@/components/Footer';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';

type SupportThread = {
  id: string;
  user_id: string;
  status: 'open' | 'closed';
  created_at: string;
  updated_at: string;
  user_name?: string | null;
  last_message?: string | null;
};

type SupportMessage = {
  id: string;
  thread_id: string;
  sender_user_id: string;
  content: string;
  created_at: string;
};

const SupportPage = () => {
  const { user, loading } = useAuth();
  const { L, language } = useLanguage();
  const [searchParams] = useSearchParams();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [threads, setThreads] = useState<SupportThread[]>([]);
  const [selectedThreadId, setSelectedThreadId] = useState<string | null>(null);
  const [messages, setMessages] = useState<SupportMessage[]>([]);
  const [message, setMessage] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [isSending, setIsSending] = useState(false);
  const [isChangingStatus, setIsChangingStatus] = useState(false);
  const handledRoute = useRef<string | null>(null);
  const userId = user?.id;
  const requestedThread = searchParams.get('thread');
  const requestedUser = searchParams.get('userId');

  const loadThreads = useCallback(async (admin: boolean, currentUserId: string) => {
    const { data, error } = await supabase
      .from('admin_support_threads')
      .select('id,user_id,status,created_at,updated_at')
      .order('updated_at', { ascending: false });
    if (error) throw error;

    const rows = (data ?? []) as SupportThread[];
    const profileIds = [...new Set(rows.map((thread) => thread.user_id))];
    const profilesResult = profileIds.length
      ? await supabase.from('profiles').select('user_id,full_name').in('user_id', profileIds)
      : { data: [], error: null };
    if (profilesResult.error) throw profilesResult.error;
    const profileById = new Map((profilesResult.data ?? []).map((profile) => [profile.user_id, profile.full_name] as const));

    const threadIds = rows.map((thread) => thread.id);
    const messagesResult = threadIds.length
      ? await supabase.from('admin_support_messages').select('thread_id,content,created_at').in('thread_id', threadIds).order('created_at', { ascending: false })
      : { data: [], error: null };
    if (messagesResult.error) throw messagesResult.error;
    const lastMessageByThread = new Map<string, string>();
    for (const item of messagesResult.data ?? []) {
      if (!lastMessageByThread.has(item.thread_id)) lastMessageByThread.set(item.thread_id, item.content);
    }

    const enriched = rows.map((thread) => ({
      ...thread,
      user_name: profileById.get(thread.user_id) ?? null,
      last_message: lastMessageByThread.get(thread.id) ?? null,
    }));

    let targetThread: SupportThread | undefined;
    if (admin && requestedUser) {
      targetThread = enriched.find((thread) => thread.user_id === requestedUser && thread.status === 'open');
      if (!targetThread) {
        const { data: created, error: createError } = await supabase
          .from('admin_support_threads')
          .insert({ user_id: requestedUser, created_by: currentUserId })
          .select('id,user_id,status,created_at,updated_at')
          .single();
        if (createError) throw createError;
        targetThread = created as SupportThread;
        const profile = profilesResult.data?.find((item) => item.user_id === requestedUser);
        targetThread.user_name = profile?.full_name ?? null;
        enriched.unshift(targetThread);
      }
    } else if (requestedThread) {
      targetThread = enriched.find((thread) => thread.id === requestedThread);
    } else if (admin) {
      targetThread = enriched[0];
    } else {
      targetThread = enriched.find((thread) => thread.user_id === currentUserId && thread.status === 'open')
        ?? enriched.find((thread) => thread.user_id === currentUserId);
    }

    setThreads(enriched);
    setSelectedThreadId(targetThread?.id ?? null);
    if (targetThread && !requestedThread) {
      const next = new URLSearchParams(searchParams);
      next.set('thread', targetThread.id);
      window.history.replaceState(null, '', `${window.location.pathname}?${next.toString()}`);
    }
    return enriched;
  }, [requestedThread, requestedUser, searchParams]);

  useEffect(() => {
    if (loading) return;
    if (!userId) {
      setIsLoading(false);
      return;
    }

    const routeKey = `${userId}:${requestedThread ?? ''}:${requestedUser ?? ''}`;
    if (handledRoute.current === routeKey) return;
    handledRoute.current = routeKey;
    let active = true;
    setIsLoading(true);
    const initialize = async () => {
      const { data, error } = await supabase.rpc('has_role', { _user_id: userId, _role: 'admin' });
      if (error) throw error;
      const admin = Boolean(data);
      if (!active) return;
      setIsAdmin(admin);
      await loadThreads(admin, userId);
    };
    void initialize().catch((error: unknown) => {
      console.error('Could not load support conversations:', error);
      toast.error(error instanceof Error ? error.message : L('تعذّر تحميل محادثات الدعم', 'Could not load support chats'));
      if (active) setThreads([]);
    }).finally(() => {
      if (active) setIsLoading(false);
    });

    return () => { active = false; };
  }, [L, loadThreads, loading, requestedThread, requestedUser, userId]);

  useEffect(() => {
    if (!selectedThreadId || !userId) {
      setMessages([]);
      return;
    }

    let active = true;
    const loadMessages = async () => {
      const { data, error } = await supabase
        .from('admin_support_messages')
        .select('id,thread_id,sender_user_id,content,created_at')
        .eq('thread_id', selectedThreadId)
        .order('created_at', { ascending: true })
        .limit(500);
      if (error) throw error;
      if (active) setMessages((data ?? []) as SupportMessage[]);

      const { error: notificationError } = await supabase
        .from('admin_support_notifications')
        .update({ is_read: true })
        .eq('recipient_user_id', userId)
        .eq('thread_id', selectedThreadId)
        .eq('is_read', false);
      if (notificationError) console.error('Could not mark support notifications as read:', notificationError);
    };
    void loadMessages().catch((error: unknown) => {
      console.error('Could not load support messages:', error);
      toast.error(L('تعذّر تحميل الرسائل', 'Could not load messages'));
    });

    const channel = supabase
      .channel(`admin-support-thread-${selectedThreadId}`)
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'admin_support_messages',
        filter: `thread_id=eq.${selectedThreadId}`,
      }, () => {
        void loadMessages().catch((error: unknown) => console.error('Could not refresh support messages:', error));
      })
      .on('postgres_changes', {
        event: 'UPDATE',
        schema: 'public',
        table: 'admin_support_threads',
        filter: `id=eq.${selectedThreadId}`,
      }, (payload) => {
        const status = (payload.new as { status?: 'open' | 'closed' }).status;
        if (status) {
          setThreads((current) => current.map((thread) => thread.id === selectedThreadId ? { ...thread, status } : thread));
        }
      })
      .subscribe();

    return () => {
      active = false;
      void supabase.removeChannel(channel);
    };
  }, [L, selectedThreadId, userId]);

  const createThread = async () => {
    if (!userId || isAdmin) return;
    const { data, error } = await supabase
      .from('admin_support_threads')
      .insert({ user_id: userId, created_by: userId })
      .select('id,user_id,status,created_at,updated_at')
      .single();
    if (error) {
      toast.error(error.message);
      return;
    }
    const thread = data as SupportThread;
    setThreads((current) => [thread, ...current]);
    setSelectedThreadId(thread.id);
    window.history.replaceState(null, '', `${window.location.pathname}?thread=${thread.id}`);
  };

  const sendMessage = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const trimmed = message.trim();
    if (!userId || !selectedThreadId || !trimmed || trimmed.length > 5000) return;
    setIsSending(true);
    const { error } = await supabase.from('admin_support_messages').insert({
      thread_id: selectedThreadId,
      sender_user_id: userId,
      content: trimmed,
    });
    setIsSending(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setMessage('');
  };

  const changeThreadStatus = async (status: 'open' | 'closed') => {
    if (!selectedThreadId) return;
    setIsChangingStatus(true);
    const { error } = await supabase.from('admin_support_threads').update({ status }).eq('id', selectedThreadId);
    setIsChangingStatus(false);
    if (error) {
      toast.error(error.message);
      return;
    }
    setThreads((current) => current.map((thread) => thread.id === selectedThreadId ? { ...thread, status } : thread));
  };

  if (loading || isLoading) {
    return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  if (!user) return <Navigate to="/auth" replace />;
  if (isAdmin === null) return <Navigate to="/" replace />;

  const selectedThread = threads.find((thread) => thread.id === selectedThreadId) ?? null;
  const canSend = selectedThread?.status === 'open';

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-6xl px-4 py-8">
        <header className="mb-6">
          <h1 className="flex items-center gap-2 text-3xl font-bold"><LifeBuoy className="h-7 w-7 text-primary" />{L('محادثة الدعم', 'Support chat')}</h1>
          <p className="mt-2 text-muted-foreground">{L('هذه المحادثة منفصلة عن محادثتك الطبية مع الطبيب.', 'This conversation is separate from your medical chat with a doctor.')}</p>
        </header>

        <div className="grid gap-5 lg:grid-cols-[minmax(16rem,0.8fr)_minmax(0,1.8fr)]">
          <Card className="h-fit">
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-lg">{isAdmin ? L('صندوق الدعم', 'Support inbox') : L('محادثاتي', 'My conversations')}</CardTitle>
              {!isAdmin && !threads.some((thread) => thread.status === 'open') && (
                <Button size="sm" onClick={() => void createThread()}>{L('بدء محادثة', 'Start chat')}</Button>
              )}
            </CardHeader>
            <CardContent className="space-y-2">
              {threads.length === 0 ? (
                <p className="text-sm text-muted-foreground">{L('لا توجد محادثات بعد.', 'No conversations yet.')}</p>
              ) : threads.map((thread) => (
                <button
                  type="button"
                  key={thread.id}
                  onClick={() => setSelectedThreadId(thread.id)}
                  className={`w-full rounded-lg border p-3 text-start transition-colors hover:bg-muted ${selectedThreadId === thread.id ? 'border-primary bg-primary/5' : ''}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="font-semibold">{isAdmin ? thread.user_name || thread.user_id : L('إدارة المنصة', 'Platform team')}</span>
                    <Badge variant={thread.status === 'open' ? 'default' : 'secondary'}>{thread.status === 'open' ? L('مفتوحة', 'Open') : L('مغلقة', 'Closed')}</Badge>
                  </span>
                  <span className="mt-1 block truncate text-sm text-muted-foreground">{thread.last_message || L('لا توجد رسائل', 'No messages yet')}</span>
                  <span className="mt-1 block text-xs text-muted-foreground">{new Date(thread.updated_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}</span>
                </button>
              ))}
            </CardContent>
          </Card>

          <Card className="flex min-h-[32rem] flex-col">
            <CardHeader className="flex flex-row items-start justify-between gap-3 border-b">
              <div>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MessageSquare className="h-5 w-5 text-primary" />
                  {selectedThread
                    ? isAdmin ? selectedThread.user_name || selectedThread.user_id : L('إدارة المنصة', 'Platform team')
                    : L('اختر محادثة', 'Select a conversation')}
                </CardTitle>
                {selectedThread && <p className="mt-1 text-xs text-muted-foreground">{selectedThread.status === 'open' ? L('يمكن إرسال الرسائل والرد عليها.', 'Messages and replies are enabled.') : L('أُغلقت هذه المحادثة ولا يمكن إرسال رسائل جديدة.', 'This conversation is closed and cannot receive new messages.')}</p>}
              </div>
              {isAdmin && selectedThread && (
                <Button size="sm" variant="outline" disabled={isChangingStatus} onClick={() => void changeThreadStatus(selectedThread.status === 'open' ? 'closed' : 'open')}>
                  {selectedThread.status === 'open' ? <XCircle className="me-2 h-4 w-4" /> : null}
                  {isChangingStatus ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : null}
                  {selectedThread.status === 'open' ? L('إغلاق المحادثة', 'Close chat') : L('إعادة فتح المحادثة', 'Reopen chat')}
                </Button>
              )}
            </CardHeader>
            <CardContent className="flex flex-1 flex-col gap-4 p-4">
              <div className="flex-1 space-y-3 overflow-y-auto" aria-live="polite">
                {!selectedThread && <p className="py-12 text-center text-sm text-muted-foreground">{L('اختر محادثة من القائمة أو ابدأ محادثة جديدة.', 'Choose a conversation or start a new one.')}</p>}
                {messages.map((item) => {
                  const isOwn = item.sender_user_id === userId;
                  return (
                    <div key={item.id} className={`max-w-[85%] rounded-xl border p-3 ${isOwn ? 'ms-auto bg-primary/5' : 'me-auto bg-muted/50'}`}>
                      <p className="mb-1 text-xs font-semibold text-muted-foreground">{isOwn ? L('أنت', 'You') : isAdmin ? L('المستخدم', 'User') : L('فريق الإدارة', 'Platform team')}</p>
                      <p className="whitespace-pre-wrap break-words text-sm leading-6">{item.content}</p>
                      <time className="mt-2 block text-end text-[11px] text-muted-foreground">{new Date(item.created_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}</time>
                    </div>
                  );
                })}
              </div>
              {canSend ? (
                <form onSubmit={sendMessage} className="flex items-end gap-2 border-t pt-4">
                  <Textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={2} maxLength={5000} placeholder={L('اكتب رسالتك...', 'Write a message...')} aria-label={L('رسالة الدعم', 'Support message')} />
                  <Button type="submit" size="icon" disabled={isSending || !message.trim()} aria-label={L('إرسال', 'Send')}>
                    {isSending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Send className="h-4 w-4" />}
                  </Button>
                </form>
              ) : selectedThread ? (
                <div className="border-t pt-4 text-center text-sm text-muted-foreground">{L('لا يمكن الرد على محادثة مغلقة.', 'Replies are disabled for closed conversations.')}</div>
              ) : null}
            </CardContent>
          </Card>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default SupportPage;
