import { useEffect, useState, type ReactNode } from 'react';
import { Loader2, ShieldAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { supabase } from '@/integrations/supabase/client';

type Restriction = { ends_at: string; reason: string };

export function AccountRestrictionGate({ children }: { children: ReactNode }) {
  const { user, loading: authLoading, signOut } = useAuth();
  const { L, language } = useLanguage();
  const [restriction, setRestriction] = useState<Restriction | null>(null);
  const [checkedUserId, setCheckedUserId] = useState<string | null>(null);
  const [restrictionError, setRestrictionError] = useState<string | null>(null);
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setRestriction(null);
      setCheckedUserId(null);
      setRestrictionError(null);
      return;
    }

    let active = true;
    setCheckedUserId(null);
    setRestriction(null);
    setRestrictionError(null);
    const checkRestriction = async () => {
      const { data, error } = await supabase
        .from('account_suspensions')
        .select('ends_at,reason')
        .eq('user_id', user.id)
        .gt('ends_at', new Date().toISOString())
        .order('ends_at', { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) {
        console.error('Could not check the current account restriction:', error);
        if (active) {
          setRestrictionError(error.message);
          setCheckedUserId(user.id);
        }
        return;
      }
      if (active) {
        setRestriction(data);
        setRestrictionError(null);
        setCheckedUserId(user.id);
      }
    };

    void checkRestriction();
    const interval = window.setInterval(() => void checkRestriction(), 30000);
    return () => {
      active = false;
      window.clearInterval(interval);
    };
  }, [authLoading, retryCount, user]);

  if (authLoading || (user && checkedUserId !== user.id && !restrictionError)) {
    return <div className="flex min-h-screen items-center justify-center" role="status"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }

  if (user && restrictionError) {
    return (
      <div className="fixed inset-0 z-[120] flex items-center justify-center bg-background/95 p-6" role="alertdialog" aria-modal="true">
        <div className="w-full max-w-lg space-y-4 rounded-2xl border border-destructive/30 bg-card p-6 text-center shadow-xl">
          <ShieldAlert className="mx-auto h-12 w-12 text-destructive" />
          <h1 className="text-2xl font-bold">{L('تعذّر التحقق من حالة الحساب', 'Could not verify account status')}</h1>
          <p className="text-muted-foreground">{restrictionError}</p>
          <div className="flex justify-center gap-2">
            <Button variant="outline" onClick={() => setRetryCount((current) => current + 1)}>{L('إعادة المحاولة', 'Retry')}</Button>
            <Button variant="ghost" onClick={() => void signOut()}>{L('تسجيل الخروج', 'Sign out')}</Button>
          </div>
        </div>
      </div>
    );
  }

  if (!restriction) return children;

  return (
    <div className="fixed inset-0 z-[120] flex items-center justify-center bg-background/95 p-6" role="alertdialog" aria-modal="true" aria-labelledby="account-restriction-title">
      <div className="w-full max-w-lg space-y-4 rounded-2xl border border-destructive/30 bg-card p-6 text-center shadow-xl">
        <ShieldAlert className="mx-auto h-12 w-12 text-destructive" />
        <h1 id="account-restriction-title" className="text-2xl font-bold">{L('الحساب مقيّد مؤقتًا', 'Account temporarily restricted')}</h1>
        <p className="text-muted-foreground">{restriction.reason}</p>
        <p className="text-sm">{L('ينتهي التقييد في', 'Restriction ends')}: {new Date(restriction.ends_at).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US')}</p>
        <Button variant="outline" onClick={() => void signOut()}>{L('تسجيل الخروج', 'Sign out')}</Button>
      </div>
    </div>
  );
}
