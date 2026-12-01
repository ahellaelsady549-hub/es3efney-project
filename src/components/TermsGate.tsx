import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { ScrollArea } from '@/components/ui/scroll-area';
import { useLanguage } from '@/contexts/LanguageContext';
import { useAuth } from '@/contexts/AuthContext';
import { supabase } from '@/integrations/supabase/client';
import { Loader2, ShieldCheck } from 'lucide-react';
import { toast } from 'sonner';

const KEY = 'es3efny_terms_accepted_v3';
const TERMS_VERSION = '2026-12-02';

const termsAr = [
  'إسعفني منصة معلومات صحية تعليمية فقط، ولا تُغني عن استشارة الطبيب أو التشخيص الطبي أو العلاج.',
  'في حالات الطوارئ اتصل فوراً بالإسعاف 123 أو الشرطة 122 أو الإطفاء 180.',
  'المحتوى والتقديرات الغذائية والتدريبية إرشادية، والمسؤولية عن أي قرار صحي تقع على المستخدم.',
  'أنت مسؤول عن دقة البيانات التي تدخلها، وعن سرية بيانات حسابك وكلمة المرور.',
  'يُمنع نشر محتوى مسيء أو مخالف للقانون في المجتمع، وقد يُحذف الحساب في حالة المخالفة.',
  'تظل بياناتك الصحية خاصة بينك وبين الطبيب المعالج. يمكن للمشرفين المصرح لهم الاطلاع على محادثات الطبيب والمستخدم والجلسات السابقة والقادمة للقراءة فقط لأغراض السلامة ومراجعة البلاغات، ويُسجل كل اطلاع إداري في سجل تدقيق. لا يستطيع المشرف إرسال رسائل داخل محادثتك الطبية.',
  'قد يرسل إليك فريق الإدارة رسائل دعم في محادثة منفصلة، ويمكنك الرد عليها. تُغلق محادثة الدعم عند إنهائها من الإدارة.',
  'يمكن تقييد الحساب مؤقتًا بسبب مخالفة، كما يمكن حذف الحساب نهائيًا. عند الحذف تُزال البيانات الشخصية والوسائط، وقد تُحتفظ بسجلات الشكاوى اللازمة بعد إزالة التفاصيل والهوية.',
  'يمكنك حذف حسابك وبياناتك الشخصية من صفحة إعداداتي في أي وقت.',
];

const termsEn = [
  'Es3efny is an educational health information platform only and is not a substitute for medical consultation, diagnosis or treatment.',
  'In an emergency, call the ambulance on 123, police 122 or fire department 180 immediately.',
  'Content and nutrition/training figures are guidance only; you remain responsible for any health decision.',
  'You are responsible for the accuracy of the data you enter and for keeping your account credentials confidential.',
  'Offensive or unlawful content is prohibited in the community and may result in account removal.',
  'Your health data remains private between you and your treating doctor. Authorized administrators may review past and upcoming doctor-user chats and sessions in read-only mode for safety and report review; each administrative view is logged. Administrators cannot send messages in your medical chat.',
  'The platform team may contact you through a separate support chat, and you can reply. Administrators may close a support conversation when it is resolved.',
  'Accounts may be temporarily restricted for violations or permanently deleted. Personal data and media are removed on deletion; necessary complaint records may be retained after identifying details are removed.',
  'You can delete your account and personal data from Settings at any time.',
];

/** Blocks the app until the user accepts the terms & conditions. */
export const TermsGate = () => {
  const { t, language, L } = useLanguage();
  const { user, loading: authLoading, signOut } = useAuth();
  const [accepted, setAccepted] = useState(false);
  const [declined, setDeclined] = useState(false);
  const [checking, setChecking] = useState(true);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [accepting, setAccepting] = useState(false);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    setChecking(true);
    setCheckError(null);
    const checkAcceptance = async () => {
      if (!user) {
        try {
          if (active) setAccepted(localStorage.getItem(KEY) === 'true');
          if (active) setChecking(false);
        } catch (error) {
          console.error('Could not read the local terms acceptance:', error);
          if (active) {
            setCheckError(error instanceof Error ? error.message : 'Could not read terms acceptance');
            setChecking(false);
          }
        }
        return;
      }

      const { data, error } = await supabase
        .from('terms_acceptances')
        .select('terms_version')
        .eq('user_id', user.id)
        .maybeSingle();
      if (error) {
        console.error('Could not check the current terms acceptance:', error);
        if (active) {
          setCheckError(error.message);
          setChecking(false);
        }
        return;
      }
      if (active) {
        setAccepted(data?.terms_version === TERMS_VERSION);
        setChecking(false);
      }
    };
    void checkAcceptance();
    return () => { active = false; };
  }, [authLoading, retryCount, user]);

  const accept = async () => {
    if (user) {
      setAccepting(true);
      const { error } = await supabase.from('terms_acceptances').upsert({
        user_id: user.id,
        terms_version: TERMS_VERSION,
        accepted_at: new Date().toISOString(),
      }, { onConflict: 'user_id' });
      setAccepting(false);
      if (error) {
        console.error('Could not save terms acceptance:', error);
        toast.error(error.message);
        return;
      }
    } else {
      try {
        localStorage.setItem(KEY, 'true');
      } catch (error) {
        console.error('Could not save local terms acceptance:', error);
        toast.error(error instanceof Error ? error.message : L('تعذّر حفظ الموافقة', 'Could not save acceptance'));
        return;
      }
    }
    setDeclined(false);
    setAccepted(true);
  };

  if (authLoading || checking) {
    return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background" role="status"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (checkError) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background p-6">
        <Card className="w-full max-w-lg">
          <CardContent className="space-y-4 p-6 text-center">
            <ShieldCheck className="mx-auto h-10 w-10 text-destructive" />
            <h1 className="text-xl font-bold">{L('تعذّر التحقق من الموافقة على الشروط', 'Could not verify terms acceptance')}</h1>
            <p className="text-sm text-muted-foreground">{checkError}</p>
            <div className="flex justify-center gap-2">
              <Button variant="outline" onClick={() => setRetryCount((current) => current + 1)}>{L('إعادة المحاولة', 'Retry')}</Button>
              {user && <Button variant="ghost" onClick={() => void signOut()}>{L('تسجيل الخروج', 'Sign out')}</Button>}
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (accepted) return null;

  const list = language === 'ar' ? termsAr : termsEn;

  if (declined) {
    return (
      <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background p-6 animate-in fade-in duration-300">
        <div className="max-w-md space-y-4 text-center">
          <ShieldCheck className="mx-auto h-10 w-10 text-primary" />
          <p className="text-lg font-medium">{t('terms.declined')}</p>
          <Button onClick={() => setDeclined(false)}>{t('terms.reconsider')}</Button>
        </div>
      </div>
    );
  }

  return (
    <Dialog open>
      <DialogContent
        className="max-w-lg animate-in fade-in zoom-in-95 duration-300 [&>button]:hidden"
        onPointerDownOutside={(e) => e.preventDefault()}
        onEscapeKeyDown={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-primary" />
            {t('terms.title')}
          </DialogTitle>
          <DialogDescription>
            {L('يرجى قراءة الشروط والموافقة عليها لاستخدام الموقع.', 'Please read and accept the terms to use the site.')}
          </DialogDescription>
        </DialogHeader>
        <ScrollArea className="max-h-[45vh] pe-3">
          <ol className="space-y-3 text-sm leading-relaxed">
            {list.map((item, i) => (
              <li key={i} className="flex gap-2">
                <span className="font-semibold text-primary">{i + 1}.</span>
                <span>{item}</span>
              </li>
            ))}
          </ol>
        </ScrollArea>
        <DialogFooter className="gap-2 sm:gap-2">
          <Button variant="outline" disabled={accepting} onClick={() => setDeclined(true)}>{t('terms.decline')}</Button>
          <Button disabled={accepting} onClick={() => void accept()}>{accepting && <Loader2 className="me-2 h-4 w-4 animate-spin" />}{t('terms.accept')}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
