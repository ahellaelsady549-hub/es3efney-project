import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarClock, Eye, Loader2, MessageSquare, RefreshCw, Search, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';

type Person = { user_id: string; full_name: string | null; email: string | null };
type Doctor = { id: string; user_id: string; specialty: string; workplace_name: string | null; profile: Person | null };
type MedicalConversation = {
  id: string;
  user_id: string;
  doctor_id: string;
  created_at: string;
  updated_at: string;
  user: Person | null;
  doctor: Doctor | null;
};
type Appointment = {
  id: string;
  user_id: string;
  doctor_id: string;
  starts_at: string;
  ends_at: string;
  status: string;
  user: Person | null;
  doctor: Doctor | null;
  conversation_id: string | null;
};
type ChatMessage = {
  id: string;
  sender_id: string;
  content: string | null;
  file_url: string | null;
  file_type: string | null;
  created_at: string;
  deleted_at: string | null;
};
type ConversationDetails = {
  conversation: { id: string };
  user: Person | null;
  doctor: Doctor | null;
  bookings: Array<{ id: string; starts_at: string; ends_at: string; status: string }>;
  booking: { id: string; starts_at: string; ends_at: string; status: string } | null;
  messages: ChatMessage[];
  messagePage: number;
  messagesHasMore: boolean;
  readOnly: true;
};

const isImage = (fileType: string | null) => Boolean(fileType && /^image\//i.test(fileType));

export function AdminChatOversight({
  mode,
  bookingId,
}: {
  mode: 'conversations' | 'sessions';
  bookingId?: string | null;
}) {
  const { L, language } = useLanguage();
  const [conversations, setConversations] = useState<MedicalConversation[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [details, setDetails] = useState<ConversationDetails | null>(null);
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [isOpening, setIsOpening] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [isLoadingMoreMessages, setIsLoadingMoreMessages] = useState(false);
  const handledBooking = useRef<string | null>(null);

  const loadList = useCallback(async (nextPage = 0, append = false) => {
    if (mode === 'sessions') {
      const { data, error } = await supabase.functions.invoke('admin-platform', {
        body: { action: 'list_appointments', page: nextPage },
      });
      if (error || data?.error) throw new Error(data?.error || error?.message || 'Could not load sessions');
      const rows = (data?.appointments ?? []) as Appointment[];
      setAppointments((current) => append ? [...current, ...rows] : rows);
      setPage(nextPage);
      setHasMore(Boolean(data?.hasMore));
      return;
    }

    const { data, error } = await supabase.functions.invoke('admin-platform', {
      body: { action: 'list_medical_conversations', page: nextPage },
    });
    if (error || data?.error) throw new Error(data?.error || error?.message || 'Could not load conversations');
    const rows = (data?.conversations ?? []) as MedicalConversation[];
    setConversations((current) => append ? [...current, ...rows] : rows);
    setPage(nextPage);
    setHasMore(rows.length === 50);
  }, [mode]);

  useEffect(() => {
    let active = true;
    setIsLoading(true);
    setDetails(null);
    setQuery('');
    void loadList(0).catch((error: unknown) => {
      console.error(`Could not load administrator ${mode}:`, error);
      toast.error(error instanceof Error ? error.message : L('تعذّر تحميل البيانات', 'Could not load data'));
    }).finally(() => {
      if (active) setIsLoading(false);
    });

    if (mode !== 'sessions') return () => { active = false; };
    const timer = window.setInterval(() => {
      void loadList().catch((error: unknown) => console.error('Could not refresh administrator session list:', error));
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [L, loadList, mode]);

  const openConversation = useCallback(async (conversationId: string, appointmentId?: string) => {
    setIsOpening(true);
    setDetails(null);
    const { data, error } = await supabase.functions.invoke('admin-platform', {
      body: {
        action: 'read_medical_conversation',
        conversationId,
        ...(appointmentId ? { bookingId: appointmentId } : {}),
      },
    });
    setIsOpening(false);
    if (error || data?.error) {
      toast.error(data?.error || error?.message || L('تعذّر فتح المحادثة', 'Could not open conversation'));
      return;
    }
    setDetails(data as ConversationDetails);
  }, [L]);

  const loadMoreMessages = async () => {
    if (!details || !details.messagesHasMore || isLoadingMoreMessages) return;
    setIsLoadingMoreMessages(true);
    const { data, error } = await supabase.functions.invoke('admin-platform', {
      body: {
        action: 'read_medical_conversation',
        conversationId: details.conversation.id,
        ...(details.booking ? { bookingId: details.booking.id } : {}),
        messagePage: details.messagePage + 1,
      },
    });
    setIsLoadingMoreMessages(false);
    if (error || data?.error) {
      toast.error(data?.error || error?.message || L('تعذّر تحميل رسائل إضافية', 'Could not load more messages'));
      return;
    }
    const nextPage = data as ConversationDetails;
    setDetails((current) => current && current.conversation.id === nextPage.conversation.id
      ? {
          ...nextPage,
          messages: [...nextPage.messages, ...current.messages],
        }
      : current);
  };

  useEffect(() => {
    if (mode !== 'sessions' || !bookingId || bookingId === handledBooking.current || isLoading) return;
    const appointment = appointments.find((item) => item.id === bookingId);
    if (!appointment) return;
    handledBooking.current = bookingId;
    if (!appointment.conversation_id) {
      toast.error(L('لا توجد محادثة مرتبطة بهذا الموعد.', 'No chat is linked to this appointment.'));
      return;
    }
    void openConversation(appointment.conversation_id, appointment.id);
  }, [appointments, bookingId, isLoading, mode, L, openConversation]);

  const filteredConversations = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return conversations;
    return conversations.filter((item) =>
      `${item.user?.full_name ?? ''} ${item.user?.email ?? ''} ${item.doctor?.profile?.full_name ?? ''} ${item.doctor?.specialty ?? ''} ${item.id}`
        .toLocaleLowerCase().includes(term),
    );
  }, [conversations, query]);

  const filteredAppointments = useMemo(() => {
    const term = query.trim().toLocaleLowerCase();
    if (!term) return appointments;
    return appointments.filter((item) =>
      `${item.user?.full_name ?? ''} ${item.user?.email ?? ''} ${item.doctor?.profile?.full_name ?? ''} ${item.doctor?.specialty ?? ''} ${item.id}`
        .toLocaleLowerCase().includes(term),
    );
  }, [appointments, query]);

  const loadMore = async () => {
    setIsLoadingMore(true);
    try {
      await loadList(page + 1, true);
    } catch (error) {
      console.error('Could not load more medical conversations:', error);
      toast.error(error instanceof Error ? error.message : L('تعذّر تحميل المزيد', 'Could not load more'));
    } finally {
      setIsLoadingMore(false);
    }
  };

  const personLabel = (person: Person | null) => person?.full_name || person?.email || L('غير معروف', 'Unknown');
  const statusLabel = (status: string) => status === 'confirmed'
    ? L('مؤكد', 'Confirmed')
    : status === 'pending'
      ? L('قيد التأكيد', 'Pending')
      : status;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-xl font-bold">
            {mode === 'sessions' ? <CalendarClock className="h-5 w-5 text-primary" /> : <MessageSquare className="h-5 w-5 text-primary" />}
            {mode === 'sessions' ? L('الجلسات والمواعيد', 'Sessions and appointments') : L('محادثات الأطباء والمستخدمين', 'Doctor-user conversations')}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {mode === 'sessions'
              ? L('تُحدّث المواعيد دوريًا. فتح أي جلسة يسجل اطلاع الإدارة ويعرضها للقراءة فقط.', 'Appointments refresh regularly. Opening a session logs administrator access and is read-only.')
              : L('لا يظهر محتوى الرسائل إلا بعد فتح المحادثة، ويُسجل كل اطلاع إداري.', 'Messages are fetched only after opening a conversation; each administrator view is audited.')}
          </p>
        </div>
        <Button variant="outline" size="icon" disabled={isLoading} onClick={() => {
          setIsLoading(true);
          void loadList().catch((error: unknown) => toast.error(error instanceof Error ? error.message : 'Refresh failed')).finally(() => setIsLoading(false));
        }} aria-label={L('تحديث القائمة', 'Refresh list')}>
          <RefreshCw className={`h-4 w-4 ${isLoading ? 'animate-spin' : ''}`} />
        </Button>
      </div>

      <div className="relative">
        <Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input className="ps-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={L('ابحث باسم المستخدم أو الطبيب أو التخصص', 'Search by user, doctor, or specialty')} />
      </div>

      <div className="grid gap-4 xl:grid-cols-[minmax(18rem,0.9fr)_minmax(0,1.4fr)]">
        <div className="space-y-3">
          {isLoading ? (
            <Card><CardContent className="flex items-center justify-center p-8"><Loader2 className="h-6 w-6 animate-spin text-primary" /></CardContent></Card>
          ) : mode === 'sessions' ? filteredAppointments.map((appointment) => {
            const current = Date.now() >= new Date(appointment.starts_at).getTime() && Date.now() <= new Date(appointment.ends_at).getTime();
            return (
              <Card key={appointment.id} className={bookingId === appointment.id ? 'border-primary' : ''}>
                <CardContent className="space-y-2 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="font-semibold">{personLabel(appointment.user)}</p>
                    <Badge variant={current ? 'default' : 'secondary'}>{current ? L('بدأت الآن', 'In progress') : statusLabel(appointment.status)}</Badge>
                  </div>
                  <p className="text-sm text-muted-foreground">{L('الطبيب', 'Doctor')}: {personLabel(appointment.doctor?.profile ?? null)} · {appointment.doctor?.specialty ?? ''}</p>
                  <p className="text-xs text-muted-foreground">{new Date(appointment.starts_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')} – {new Date(appointment.ends_at).toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US')}</p>
                  <Button size="sm" variant="outline" disabled={!appointment.conversation_id || isOpening} onClick={() => appointment.conversation_id && void openConversation(appointment.conversation_id, appointment.id)}>
                    <Eye className="me-2 h-4 w-4" />{L('دخول للقراءة فقط', 'Open read-only')}
                  </Button>
                </CardContent>
              </Card>
            );
          }) : filteredConversations.map((conversation) => (
            <Card key={conversation.id} className={details?.conversation.id === conversation.id ? 'border-primary' : ''}>
              <CardContent className="space-y-2 p-4">
                <p className="font-semibold">{personLabel(conversation.user)}</p>
                <p className="text-sm text-muted-foreground">{L('الطبيب', 'Doctor')}: {personLabel(conversation.doctor?.profile ?? null)} · {conversation.doctor?.specialty ?? ''}</p>
                <p className="text-xs text-muted-foreground">{new Date(conversation.updated_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}</p>
                <Button size="sm" variant="outline" disabled={isOpening} onClick={() => void openConversation(conversation.id)}>
                  <Eye className="me-2 h-4 w-4" />{L('عرض المحادثة للقراءة فقط', 'View read-only conversation')}
                </Button>
              </CardContent>
            </Card>
          ))}
          {!isLoading && mode === 'sessions' && filteredAppointments.length === 0 && <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">{L('لا توجد مواعيد مطابقة.', 'No matching appointments.')}</p>}
          {!isLoading && mode === 'conversations' && filteredConversations.length === 0 && <p className="rounded-lg border p-6 text-center text-sm text-muted-foreground">{L('لا توجد محادثات مطابقة.', 'No matching conversations.')}</p>}
          {hasMore && (
            <Button className="w-full" variant="outline" onClick={() => void loadMore()} disabled={isLoadingMore}>
              {isLoadingMore && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              {mode === 'conversations' ? L('تحميل محادثات أقدم', 'Load older conversations') : L('تحميل مواعيد إضافية', 'Load more appointments')}
            </Button>
          )}
        </div>

        <Card className="min-h-[28rem]">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-lg">
              <ShieldCheck className="h-5 w-5 text-primary" />
              {details
                ? `${personLabel(details.user)} · ${personLabel(details.doctor?.profile ?? null)}`
                : L('معاينة المحادثة', 'Conversation preview')}
            </CardTitle>
            <p className="text-xs text-muted-foreground">{details ? L('عرض للقراءة فقط · تم تسجيل هذا الاطلاع', 'Read-only view · this access was logged') : L('اختر محادثة أو موعدًا للاطلاع على التفاصيل.', 'Select a conversation or appointment to view details.')}</p>
          </CardHeader>
          <CardContent className="space-y-3">
            {isOpening && <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{L('جارٍ تسجيل الدخول وفتح المحادثة...', 'Logging access and opening conversation...')}</div>}
            {details?.booking && (
              <div className="rounded-lg border bg-muted/40 p-3 text-sm">
                <p className="font-semibold">{L('موعد الجلسة', 'Session appointment')}</p>
                <p>{new Date(details.booking.starts_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')} – {new Date(details.booking.ends_at).toLocaleTimeString(language === 'ar' ? 'ar-EG' : 'en-US')}</p>
                <p>{statusLabel(details.booking.status)}</p>
              </div>
            )}
            {details && (
              <div className="max-h-[55vh] space-y-3 overflow-y-auto rounded-lg border p-3" aria-live="polite">
                {details.messagesHasMore && (
                  <Button className="w-full" variant="outline" disabled={isLoadingMoreMessages} onClick={() => void loadMoreMessages()}>
                    {isLoadingMoreMessages && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
                    {L('تحميل رسائل إضافية', 'Load more messages')}
                  </Button>
                )}
                {details.messages.length === 0 && <p className="py-8 text-center text-sm text-muted-foreground">{L('لا توجد رسائل في هذه المحادثة.', 'This conversation has no messages.')}</p>}
                {details.messages.map((message) => {
                  const isDoctor = message.sender_id === details.doctor?.user_id;
                  return (
                    <article key={message.id} className="rounded-lg border bg-background p-3">
                      <div className="mb-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>{isDoctor ? L('الطبيب', 'Doctor') : L('المستخدم', 'User')}</span>
                        <time>{new Date(message.created_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}</time>
                      </div>
                      {message.deleted_at ? (
                        <p className="text-sm italic text-muted-foreground">{L('تم حذف هذه الرسالة من صاحبها.', 'This message was deleted by its sender.')}</p>
                      ) : message.content ? (
                        <p className="whitespace-pre-wrap break-words text-sm leading-6">{message.content}</p>
                      ) : null}
                      {message.file_url && isImage(message.file_type) && (
                        <a href={message.file_url} target="_blank" rel="noreferrer" className="mt-2 block">
                          <img src={message.file_url} alt={L('مرفق في المحادثة', 'Conversation attachment')} className="max-h-64 max-w-full rounded-md object-contain" />
                        </a>
                      )}
                      {message.file_url && !isImage(message.file_type) && (
                        <a href={message.file_url} target="_blank" rel="noreferrer" className="mt-2 inline-block text-sm text-primary underline">{L('فتح المرفق', 'Open attachment')}</a>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
