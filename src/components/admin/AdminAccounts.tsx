import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription,
  AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { medicalSpecialties } from '@/data/specialties';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import { BriefcaseMedical, ChevronDown, ChevronUp, Clock3, FileText, Link as LinkIcon, Loader2, Mail, Search, ShieldAlert, ShieldCheck, Trash2 } from 'lucide-react';
import { AIResponse } from '@/components/AIResponse';

type RegisteredAccount = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  roles: string[];
};

type Restriction = {
  id: string;
  user_id: string;
  ends_at: string;
  reason: string;
};

type IdentityRecord = {
  id: string;
  user_id: string;
  national_id: string;
  governorate: string;
  home_address: string;
  id_front_path: string;
  id_back_path: string;
  account_type: string;
  status: string;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type DoctorRequest = {
  id: string;
  user_id: string;
  applicant_name: string | null;
  applicant_email: string | null;
  specialty: string;
  bio: string | null;
  national_id: string;
  governorate: string;
  home_address: string;
  workplace_type: string | null;
  workplace_name: string | null;
  workplace_address: string | null;
  id_front_path: string;
  id_back_path: string;
  ai_identity_review: string | null;
  cv_url: string | null;
  cv_link: string | null;
  portfolio_url: string | null;
  ai_cv_review: string | null;
  status: string;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
};

type DoctorProfile = {
  id: string;
  specialty: string;
  bio: string | null;
  workplace_type: string | null;
  workplace_name: string | null;
  workplace_address: string | null;
  cv_url: string | null;
  cv_link: string | null;
  portfolio_url: string | null;
  ai_cv_review: string | null;
};

type AccountDetails = {
  identities: IdentityRecord[];
  doctorRequests: DoctorRequest[];
  doctorProfile: DoctorProfile | null;
  loadErrors: string[];
};

const formatDate = (value: string | null, language: string) =>
  value ? new Date(value).toLocaleString(language === 'ar' ? 'ar-EG' : 'en-US') : '—';

export function AdminAccounts({
  accounts,
  restrictions,
  refresh,
}: {
  accounts: RegisteredAccount[];
  restrictions: Restriction[];
  refresh: () => Promise<unknown>;
}) {
  const { user } = useAuth();
  const { L, language } = useLanguage();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [details, setDetails] = useState<Record<string, AccountDetails>>({});
  const [loadingDetailsId, setLoadingDetailsId] = useState<string | null>(null);
  const [restrictingAccount, setRestrictingAccount] = useState<RegisteredAccount | null>(null);
  const [deletingAccount, setDeletingAccount] = useState<RegisteredAccount | null>(null);
  const [typedConfirmation, setTypedConfirmation] = useState('');
  const [restrictionDuration, setRestrictionDuration] = useState('7d');
  const [customEnd, setCustomEnd] = useState('');
  const [restrictionReason, setRestrictionReason] = useState('');
  const [busy, setBusy] = useState(false);

  const filteredAccounts = useMemo(() => {
    const searchTerm = query.trim().toLocaleLowerCase();
    return accounts.filter((account) => {
      const matchesSearch = !searchTerm
        || `${account.full_name ?? ''} ${account.email ?? ''} ${account.user_id}`.toLocaleLowerCase().includes(searchTerm);
      const isDoctor = account.roles.includes('doctor');
      const matchesRole = roleFilter === 'all' || (roleFilter === 'doctor' ? isDoctor : !isDoctor);
      return matchesSearch && matchesRole;
    });
  }, [accounts, query, roleFilter]);

  const restrictionByUserId = useMemo(() => {
    const active = restrictions.filter((restriction) => new Date(restriction.ends_at).getTime() > Date.now());
    return new Map(active.map((restriction) => [restriction.user_id, restriction]));
  }, [restrictions]);

  const loadDetails = async (account: RegisteredAccount, retry = false) => {
    if (details[account.user_id] && !retry) return;
    setLoadingDetailsId(account.user_id);
    try {
      const [identityResult, doctorResult, profileResult] = await Promise.all([
        supabase.from('identity_applications').select('*').eq('user_id', account.user_id).order('created_at', { ascending: false }),
        supabase.from('doctor_verification_requests').select('*').eq('user_id', account.user_id).order('created_at', { ascending: false }),
        supabase.from('doctors').select('id,specialty,bio,workplace_type,workplace_name,workplace_address,cv_url,cv_link,portfolio_url,ai_cv_review').eq('user_id', account.user_id).maybeSingle(),
      ]);
      const loadErrors = [
        identityResult.error && `${L('تعذّر تحميل سجل الهوية', 'Could not load identity history')}: ${identityResult.error.message}`,
        doctorResult.error && `${L('تعذّر تحميل طلبات توثيق الطبيب', 'Could not load doctor applications')}: ${doctorResult.error.message}`,
        profileResult.error && `${L('تعذّر تحميل الملف المهني الحالي', 'Could not load the current professional profile')}: ${profileResult.error.message}`,
      ].filter((error): error is string => Boolean(error));
      for (const error of loadErrors) console.error(error);
      setDetails((current) => ({
        ...current,
        [account.user_id]: {
          identities: identityResult.error ? [] : (identityResult.data ?? []) as IdentityRecord[],
          doctorRequests: doctorResult.error ? [] : (doctorResult.data ?? []) as DoctorRequest[],
          doctorProfile: profileResult.data as DoctorProfile | null,
          loadErrors,
        },
      }));
      if (loadErrors.length) {
        toast.error(L('تم تحميل البيانات المتاحة، لكن تعذّر تحميل بعض السجلات.', 'Available details loaded, but some records could not be fetched.'));
      }
      void supabase.functions.invoke('admin-platform', {
        body: { action: 'read_account_details', userId: account.user_id },
      }).catch((error) => {
        console.warn('Could not record private account detail access:', error);
      });
    } catch (error) {
      console.error('Could not load private account details:', error);
      toast.error(error instanceof Error ? error.message : L('تعذّر تحميل تفاصيل الحساب', 'Could not load account details'));
    } finally {
      setLoadingDetailsId(null);
    }
  };

  const toggleDetails = (account: RegisteredAccount) => {
    if (expandedId === account.user_id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(account.user_id);
    void loadDetails(account);
  };

  const openIdentityDocument = async (path: string) => {
    const { data, error } = await supabase.storage.from('identity-documents').createSignedUrl(path, 300);
    if (error || !data) {
      toast.error(error?.message || L('تعذّر فتح مستند الهوية', 'Could not open identity document'));
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const openCv = async (value: string) => {
    if (/^https?:\/\//i.test(value)) {
      window.open(value, '_blank', 'noopener,noreferrer');
      return;
    }

    const path = value.startsWith('storage:') ? value.slice('storage:'.length) : value;
    const { data, error } = await supabase.storage.from('doctor-cvs').createSignedUrl(path, 600);
    if (error || !data) {
      toast.error(error?.message || L('تعذّر فتح السيرة الذاتية', 'Could not open the CV'));
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const openExternalUrl = (value: string) => {
    if (!/^https?:\/\//i.test(value)) {
      toast.error(L('الرابط غير صالح', 'Invalid link'));
      return;
    }
    window.open(value, '_blank', 'noopener,noreferrer');
  };

  const applyRestriction = async () => {
    if (!restrictingAccount || !user) return;
    const reason = restrictionReason.trim();
    if (reason.length < 5) {
      toast.error(L('اكتب سببًا من 5 أحرف على الأقل', 'Enter a reason with at least 5 characters'));
      return;
    }
    const endsAt = restrictionDuration === 'custom'
      ? new Date(customEnd)
      : new Date(Date.now() + Number(restrictionDuration) * 1000);
    if (!Number.isFinite(endsAt.getTime()) || endsAt.getTime() <= Date.now()) {
      toast.error(L('اختر تاريخ انتهاء صحيحًا في المستقبل', 'Choose a valid future end date'));
      return;
    }

    setBusy(true);
    const { data, error } = await supabase.functions.invoke('admin-platform', {
      body: { action: 'restrict_account', userId: restrictingAccount.user_id, endsAt: endsAt.toISOString(), reason },
    });
    setBusy(false);
    if (error || data?.error) {
      toast.error(data?.error || error?.message || L('تعذّر تقييد الحساب', 'Could not restrict account'));
      return;
    }
    toast.success(L('تم تقييد الحساب حتى الموعد المحدد', 'Account restricted until the selected time'));
    setRestrictingAccount(null);
    setRestrictionReason('');
    await refresh();
  };

  const liftRestriction = async (account: RegisteredAccount) => {
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('admin-platform', {
      body: { action: 'lift_account_restriction', userId: account.user_id },
    });
    setBusy(false);
    if (error || data?.error) {
      toast.error(data?.error || error?.message || L('تعذّر رفع التقييد', 'Could not lift restriction'));
      return;
    }
    toast.success(L('تم رفع التقييد عن الحساب', 'Account restriction lifted'));
    await refresh();
  };

  const deleteAccount = async () => {
    if (!deletingAccount) return;
    setBusy(true);
    const { data, error } = await supabase.functions.invoke('admin-platform', {
      body: { action: 'delete_account', userId: deletingAccount.user_id },
    });
    setBusy(false);
    if (error || data?.error) {
      toast.error(data?.error || error?.message || L('تعذّر حذف الحساب', 'Could not delete account'));
      return;
    }
    toast.success(L('تم حذف الحساب وإزالة بياناته الشخصية', 'Account and personal data deleted'));
    setDeletingAccount(null);
    setTypedConfirmation('');
    await refresh();
  };

  const statusLabel = (status: string) => status === 'approved'
    ? L('مقبول', 'Approved')
    : status === 'rejected'
      ? L('مرفوض', 'Rejected')
      : status === 'pending'
        ? L('قيد المراجعة', 'Pending')
        : status;

  const statusBadge = (status: string) => (
    <Badge variant={status === 'approved' ? 'default' : status === 'rejected' ? 'destructive' : 'secondary'}>{statusLabel(status)}</Badge>
  );

  const visibleAccounts = filteredAccounts.slice(0, visibleCount);
  const deleteConfirmation = deletingAccount?.email || deletingAccount?.user_id || '';

  return (
    <section className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
        <div className="relative">
          <Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
          <Input className="ps-9" value={query} onChange={(event) => { setQuery(event.target.value); setVisibleCount(12); }} placeholder={L('ابحث بالاسم أو البريد أو المعرّف', 'Search by name, email, or account ID')} />
        </div>
        <Select value={roleFilter} onValueChange={setRoleFilter}>
          <SelectTrigger aria-label={L('نوع الحساب', 'Account type')}><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="all">{L('كل الحسابات', 'All accounts')}</SelectItem>
            <SelectItem value="user">{L('المستخدمون', 'Users')}</SelectItem>
            <SelectItem value="doctor">{L('الأطباء', 'Doctors')}</SelectItem>
          </SelectContent>
        </Select>
      </div>
      <p className="text-sm text-muted-foreground">{L('عدد النتائج', 'Results')}: {filteredAccounts.length}</p>

      {visibleAccounts.map((account) => {
        const accountDetails = details[account.user_id];
        const suspension = restrictionByUserId.get(account.user_id);
        const isExpanded = expandedId === account.user_id;
        const accountType = account.roles.includes('doctor') ? L('طبيب', 'Doctor') : L('مستخدم', 'User');

        return (
          <Card key={account.user_id}>
            <CardHeader className="pb-3">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                    <span className="truncate">{account.full_name || account.email || account.user_id}</span>
                    <Badge variant="outline">{accountType}</Badge>
                    {suspension && <Badge variant="destructive">{L('مقيّد', 'Restricted')}</Badge>}
                  </CardTitle>
                  <p className="mt-1 break-all text-sm text-muted-foreground">{account.email || account.user_id}</p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {L('تاريخ التسجيل', 'Registered')}: {formatDate(account.created_at, language)}
                    {' · '}
                    {L('آخر دخول', 'Last sign-in')}: {formatDate(account.last_sign_in_at, language)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" variant="outline" onClick={() => navigate(`/support?userId=${account.user_id}`)}>
                    <Mail className="me-2 h-4 w-4" />{L('مراسلة', 'Message')}
                  </Button>
                  {suspension ? (
                    <Button size="sm" variant="outline" disabled={busy} onClick={() => void liftRestriction(account)}>
                      {busy ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : <ShieldCheck className="me-2 h-4 w-4" />}
                      {L('رفع التقييد', 'Lift restriction')}
                    </Button>
                  ) : (
                    <Button size="sm" variant="outline" onClick={() => setRestrictingAccount(account)}>
                      <ShieldAlert className="me-2 h-4 w-4" />{L('تقييد مؤقت', 'Restrict temporarily')}
                    </Button>
                  )}
                  <Button size="sm" variant="destructive" onClick={() => { setDeletingAccount(account); setTypedConfirmation(''); }}>
                    <Trash2 className="me-2 h-4 w-4" />{L('حذف الحساب', 'Delete account')}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={() => toggleDetails(account)} aria-expanded={isExpanded}>
                    {isExpanded ? <ChevronUp className="me-2 h-4 w-4" /> : <ChevronDown className="me-2 h-4 w-4" />}
                    {isExpanded ? L('إخفاء التفاصيل', 'Hide details') : L('بيانات التسجيل', 'Registration details')}
                  </Button>
                </div>
              </div>
            </CardHeader>
            {isExpanded && (
              <CardContent className="space-y-4 border-t pt-4">
                {suspension && (
                  <div className="rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
                    <p className="font-semibold">{L('سبب التقييد', 'Restriction reason')}: {suspension.reason}</p>
                    <p className="mt-1 text-muted-foreground">{L('ينتهي في', 'Ends')}: {formatDate(suspension.ends_at, language)}</p>
                  </div>
                )}
                {loadingDetailsId === account.user_id ? (
                  <div className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />{L('جارٍ تحميل السجل الخاص...', 'Loading private registration history...')}</div>
                ) : !accountDetails ? (
                  <p className="text-sm text-muted-foreground">{L('تعذّر تحميل البيانات؛ أغلق وافتح التفاصيل لإعادة المحاولة.', 'Details could not be loaded. Close and reopen them to retry.')}</p>
                ) : (
                  <>
                    {accountDetails.loadErrors.length > 0 && (
                      <div role="alert" className="space-y-2 rounded-lg border border-destructive/30 bg-destructive/5 p-3 text-sm">
                        {accountDetails.loadErrors.map((error) => <p key={error}>{error}</p>)}
                        <Button size="sm" variant="outline" onClick={() => void loadDetails(account, true)} disabled={loadingDetailsId === account.user_id}>
                          {L('إعادة تحميل البيانات', 'Retry loading details')}
                        </Button>
                      </div>
                    )}
                    <section className="space-y-2">
                      <h3 className="font-semibold">{L('سجل توثيق الهوية', 'Identity verification history')}</h3>
                      {accountDetails.identities.length === 0
                        ? <p className="text-sm text-muted-foreground">{L('لا توجد طلبات توثيق هوية.', 'No identity applications.')}</p>
                        : accountDetails.identities.map((identity) => (
                          <div key={identity.id} className="space-y-2 rounded-lg border p-3 text-sm">
                            <div className="flex flex-wrap items-center gap-2">{statusBadge(identity.status)}<Badge variant="outline">{identity.account_type === 'doctor' ? L('طبيب', 'Doctor') : L('مستخدم', 'User')}</Badge><span className="text-muted-foreground">{formatDate(identity.created_at, language)}</span></div>
                            <p><b>{L('الرقم القومي', 'National ID')}:</b> {identity.national_id}</p>
                            <p><b>{L('المحافظة', 'Governorate')}:</b> {identity.governorate}</p>
                            <p><b>{L('عنوان السكن', 'Home address')}:</b> {identity.home_address}</p>
                            {identity.rejection_reason && <p className="text-destructive"><b>{L('سبب الرفض', 'Rejection reason')}:</b> {identity.rejection_reason}</p>}
                            {identity.reviewed_at && <p className="text-muted-foreground">{L('تاريخ المراجعة', 'Reviewed')}: {formatDate(identity.reviewed_at, language)}</p>}
                            <div className="flex flex-wrap gap-2">
                              <Button size="sm" variant="outline" onClick={() => void openIdentityDocument(identity.id_front_path)}>{L('عرض وجه البطاقة', 'View ID front')}</Button>
                              <Button size="sm" variant="outline" onClick={() => void openIdentityDocument(identity.id_back_path)}>{L('عرض ظهر البطاقة', 'View ID back')}</Button>
                            </div>
                          </div>
                        ))}
                    </section>
                    <section className="space-y-2">
                      <h3 className="flex items-center gap-2 font-semibold"><BriefcaseMedical className="h-4 w-4 text-primary" />{L('سجل طلبات الأطباء', 'Doctor application history')}</h3>
                      {accountDetails.doctorRequests.length === 0
                        ? <p className="text-sm text-muted-foreground">{L('لا توجد طلبات طبيب.', 'No doctor applications.')}</p>
                        : accountDetails.doctorRequests.map((request) => (
                          <div key={request.id} className="space-y-1 rounded-lg border p-3 text-sm">
                            <div className="flex flex-wrap items-center gap-2">{statusBadge(request.status)}<span className="text-muted-foreground">{formatDate(request.created_at, language)}</span></div>
                            <p><b>{L('التخصص', 'Specialty')}:</b> {medicalSpecialties.find((specialty) => specialty.value === request.specialty)?.[language === 'ar' ? 'labelAr' : 'labelEn'] || request.specialty}</p>
                            {request.bio && <p><b>{L('النبذة', 'Bio')}:</b> {request.bio}</p>}
                            <p><b>{L('الرقم القومي', 'National ID')}:</b> {request.national_id}</p>
                            <p><b>{L('المحافظة', 'Governorate')}:</b> {request.governorate}</p>
                            <p><b>{L('عنوان السكن', 'Home address')}:</b> {request.home_address}</p>
                            {request.workplace_name && <p><b>{L('جهة العمل', 'Workplace')}:</b> {request.workplace_name}</p>}
                            {request.workplace_address && <p><b>{L('عنوان جهة العمل', 'Workplace address')}:</b> {request.workplace_address}</p>}
                            {request.ai_identity_review && <div><b>{L('مراجعة الهوية آلياً', 'AI identity review')}:</b><AIResponse content={request.ai_identity_review} className="mt-1 text-muted-foreground" /></div>}
                            {request.ai_cv_review && <div><b>{L('مراجعة السيرة الذاتية', 'CV review')}:</b><AIResponse content={request.ai_cv_review} className="mt-1 text-muted-foreground" /></div>}
                            {request.rejection_reason && <p className="text-destructive"><b>{L('سبب الرفض', 'Rejection reason')}:</b> {request.rejection_reason}</p>}
                            {request.reviewed_at && <p className="text-muted-foreground">{L('تاريخ المراجعة', 'Reviewed')}: {formatDate(request.reviewed_at, language)}</p>}
                            <div className="flex flex-wrap gap-2">
                              <Button size="sm" variant="outline" onClick={() => void openIdentityDocument(request.id_front_path)}>{L('عرض وجه البطاقة', 'View ID front')}</Button>
                              <Button size="sm" variant="outline" onClick={() => void openIdentityDocument(request.id_back_path)}>{L('عرض ظهر البطاقة', 'View ID back')}</Button>
                              {request.cv_url && <Button size="sm" variant="outline" onClick={() => void openCv(request.cv_url!)}><FileText className="me-1 h-4 w-4" />{L('عرض السيرة الذاتية', 'View CV')}</Button>}
                              {request.cv_link && <Button size="sm" variant="outline" onClick={() => openExternalUrl(request.cv_link!)}><LinkIcon className="me-1 h-4 w-4" />{L('رابط السيرة الذاتية', 'CV link')}</Button>}
                              {request.portfolio_url && <Button size="sm" variant="outline" onClick={() => openExternalUrl(request.portfolio_url!)}><LinkIcon className="me-1 h-4 w-4" />{L('رابط الأعمال', 'Portfolio link')}</Button>}
                            </div>
                          </div>
                        ))}
                      {accountDetails.doctorProfile && (
                        <div className="rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm">
                          <p className="font-semibold">{L('الملف المهني الحالي', 'Current professional profile')}</p>
                          <p className="mt-1"><b>{L('التخصص', 'Specialty')}:</b> {medicalSpecialties.find((specialty) => specialty.value === accountDetails.doctorProfile?.specialty)?.[language === 'ar' ? 'labelAr' : 'labelEn'] || accountDetails.doctorProfile.specialty}</p>
                          {accountDetails.doctorProfile.bio && <p><b>{L('النبذة', 'Bio')}:</b> {accountDetails.doctorProfile.bio}</p>}
                          {accountDetails.doctorProfile.workplace_name && <p><b>{L('جهة العمل', 'Workplace')}:</b> {accountDetails.doctorProfile.workplace_name}</p>}
                          {accountDetails.doctorProfile.workplace_address && <p><b>{L('العنوان المهني', 'Workplace address')}:</b> {accountDetails.doctorProfile.workplace_address}</p>}
                          {accountDetails.doctorProfile.ai_cv_review && <div><b>{L('مراجعة السيرة الذاتية', 'CV review')}:</b><AIResponse content={accountDetails.doctorProfile.ai_cv_review} className="mt-1 text-muted-foreground" /></div>}
                          <div className="mt-2 flex flex-wrap gap-2">
                            {accountDetails.doctorProfile.cv_url && <Button size="sm" variant="outline" onClick={() => void openCv(accountDetails.doctorProfile!.cv_url!)}><FileText className="me-1 h-4 w-4" />{L('عرض السيرة الذاتية', 'View CV')}</Button>}
                            {accountDetails.doctorProfile.cv_link && <Button size="sm" variant="outline" onClick={() => openExternalUrl(accountDetails.doctorProfile!.cv_link!)}><LinkIcon className="me-1 h-4 w-4" />{L('رابط السيرة الذاتية', 'CV link')}</Button>}
                            {accountDetails.doctorProfile.portfolio_url && <Button size="sm" variant="outline" onClick={() => openExternalUrl(accountDetails.doctorProfile!.portfolio_url!)}><LinkIcon className="me-1 h-4 w-4" />{L('رابط الأعمال', 'Portfolio link')}</Button>}
                          </div>
                        </div>
                      )}
                    </section>
                  </>
                )}
              </CardContent>
            )}
          </Card>
        );
      })}

      {filteredAccounts.length === 0 && <p className="rounded-lg border p-8 text-center text-sm text-muted-foreground">{L('لا توجد حسابات مطابقة للبحث.', 'No accounts match your search.')}</p>}
      {visibleCount < filteredAccounts.length && (
        <div className="text-center">
          <Button variant="outline" onClick={() => setVisibleCount((count) => count + 12)}>{L('إظهار المزيد', 'Show more')}</Button>
        </div>
      )}

      <AlertDialog open={Boolean(restrictingAccount)} onOpenChange={(open) => {
        if (!open && !busy) {
          setRestrictingAccount(null);
          setRestrictionReason('');
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>{L('تقييد الحساب مؤقتًا', 'Temporarily restrict account')}</AlertDialogTitle>
            <AlertDialogDescription>{restrictingAccount?.email || restrictingAccount?.full_name}</AlertDialogDescription>
          </AlertDialogHeader>
          <div className="space-y-3">
            <Label>{L('مدة التقييد', 'Restriction duration')}</Label>
            <Select value={restrictionDuration} onValueChange={setRestrictionDuration}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="86400">{L('24 ساعة', '24 hours')}</SelectItem>
                <SelectItem value="604800">{L('7 أيام', '7 days')}</SelectItem>
                <SelectItem value="2592000">{L('30 يومًا', '30 days')}</SelectItem>
                <SelectItem value="7776000">{L('90 يومًا', '90 days')}</SelectItem>
                <SelectItem value="custom">{L('تاريخ مخصص', 'Custom date')}</SelectItem>
              </SelectContent>
            </Select>
            {restrictionDuration === 'custom' && (
              <Input type="datetime-local" value={customEnd} onChange={(event) => setCustomEnd(event.target.value)} aria-label={L('تاريخ انتهاء التقييد', 'Restriction end date')} />
            )}
            <Label htmlFor="restriction-reason">{L('سبب التقييد', 'Reason')}</Label>
            <Textarea id="restriction-reason" value={restrictionReason} onChange={(event) => setRestrictionReason(event.target.value)} maxLength={1000} rows={3} />
          </div>
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{L('إلغاء', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={(event) => { event.preventDefault(); void applyRestriction(); }}>
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              <Clock3 className="me-2 h-4 w-4" />{L('تأكيد التقييد', 'Confirm restriction')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      <AlertDialog open={Boolean(deletingAccount)} onOpenChange={(open) => {
        if (!open && !busy) {
          setDeletingAccount(null);
          setTypedConfirmation('');
        }
      }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle className="text-destructive">{L('حذف الحساب نهائيًا؟', 'Permanently delete this account?')}</AlertDialogTitle>
            <AlertDialogDescription>
              {L('سيُحذف الملف والبيانات الشخصية والوسائط، وستُخفى هوية سجلات الشكاوى اللازمة. هذا الإجراء لا يمكن التراجع عنه. اكتب البريد الإلكتروني للتأكيد:', 'The profile, personal data, and media will be deleted; necessary complaint records will be anonymized. This cannot be undone. Type the account email to confirm:')}
              <span className="mt-2 block break-all font-semibold text-foreground">{deletingAccount?.email || deletingAccount?.user_id}</span>
            </AlertDialogDescription>
          </AlertDialogHeader>
          <Input value={typedConfirmation} onChange={(event) => setTypedConfirmation(event.target.value)} autoComplete="off" aria-label={L('اكتب البريد الإلكتروني للتأكيد', 'Type the email to confirm')} />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>{L('إلغاء', 'Cancel')}</AlertDialogCancel>
            <AlertDialogAction
              disabled={!deletingAccount || busy || typedConfirmation.trim().toLowerCase() !== deleteConfirmation.toLowerCase()}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
              onClick={(event) => { event.preventDefault(); void deleteAccount(); }}
            >
              {busy && <Loader2 className="me-2 h-4 w-4 animate-spin" />}
              <Trash2 className="me-2 h-4 w-4" />{L('حذف نهائي', 'Delete permanently')}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}
