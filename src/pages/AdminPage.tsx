import { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { Header } from '@/components/Header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Textarea } from '@/components/ui/textarea';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Loader2, Check, X, FileText, Link as LinkIcon, Flag, Image as ImageIcon, Clock } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { toast } from 'sonner';
import { ChatBansAdmin } from '@/components/chat/ChatBansAdmin';
import { medicalSpecialties } from '@/data/specialties';
import { AIResponse } from '@/components/AIResponse';
import { AdminAccounts } from '@/components/admin/AdminAccounts';
import { AdminChatOversight } from '@/components/admin/AdminChatOversight';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

type Doc = {
  id: string; doctor_id: string; user_id: string; full_name: string | null; email: string | null; specialty: string; bio: string | null;
  national_id: string; governorate: string; home_address: string; id_front_path: string; id_back_path: string; ai_identity_review: string | null;
  cv_url: string | null; cv_link: string | null; portfolio_url: string | null; workplace_type: string | null; workplace_name: string | null; workplace_address: string | null;
  verification_status: string | null; is_verified: boolean | null; status: string;
  ai_cv_review: string | null; rejection_reason: string | null; reviewed_at: string | null; created_at: string;
};

type IdentityApplication = {
  id: string;
  user_id: string;
  national_id: string;
  governorate: string;
  home_address: string;
  id_front_path: string;
  id_back_path: string;
  account_type: 'doctor' | 'user';
  status: 'pending' | 'approved' | 'rejected';
  ai_review: string | null;
  rejection_reason: string | null;
  reviewed_at: string | null;
  created_at: string;
  profile?: { full_name: string | null; email: string | null };
  professional?: {
    id: string;
    specialty: string;
    bio: string | null;
    cv_url: string | null;
    cv_link: string | null;
    portfolio_url: string | null;
    ai_cv_review: string | null;
    workplace_type: string | null;
    workplace_name: string | null;
    workplace_address: string | null;
  };
};

type UserReport = {
  id: string;
  reporter_id: string | null;
  target_type: string;
  target_user_id: string | null;
  target_doctor_id: string | null;
  reason: string;
  image_path: string | null;
  status: string;
  admin_notes: string | null;
  reviewed_by: string | null;
  reviewed_at: string | null;
  created_at: string;
  updated_at: string;
  reporter_name: string | null;
  target_name: string | null;
  target_specialty: string | null;
  target_workplace: string | null;
};

type RegisteredAccount = {
  user_id: string;
  full_name: string | null;
  email: string | null;
  created_at: string;
  last_sign_in_at: string | null;
  roles: string[];
};

type AccountRestriction = {
  id: string;
  user_id: string;
  ends_at: string;
  reason: string;
};

const adminTabs = new Set(['new', 'done', 'identity', 'reports', 'bans', 'accounts', 'chats', 'sessions', 'support']);

const AdminPage = () => {
  const { user, loading } = useAuth();
  const { L } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const [docs, setDocs] = useState<Doc[]>([]);
  const [identityApplications, setIdentityApplications] = useState<IdentityApplication[]>([]);
  const [reports, setReports] = useState<UserReport[]>([]);
  const [accounts, setAccounts] = useState<RegisteredAccount[]>([]);
  const [accountRestrictions, setAccountRestrictions] = useState<AccountRestriction[]>([]);
  const [reportSearch, setReportSearch] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState('all');
  const [visibleReportCount, setVisibleReportCount] = useState(12);
  const [activeTab, setActiveTab] = useState(() => {
    const requestedTab = new URLSearchParams(window.location.search).get('tab');
    return requestedTab && adminTabs.has(requestedTab) ? requestedTab : 'new';
  });
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [updatingReportId, setUpdatingReportId] = useState<string | null>(null);
  const doctorRpcErrorShown = useRef(false);
  const identityQueryErrorShown = useRef(false);
  const reportsQueryErrorShown = useRef(false);
  const reportDetailsErrorShown = useRef(false);
  const accountsQueryErrorShown = useRef(false);
  const restrictionsQueryErrorShown = useRef(false);

  const load = useCallback(async () => {
    const [doctorResult, identityResult, reportsResult, accountsResult, restrictionsResult] = await Promise.all([
      supabase.from('doctor_verification_requests').select('*').order('created_at', { ascending: false }),
      supabase.from('identity_applications').select('*').order('created_at', { ascending: false }),
      supabase.from('user_reports').select('*').order('created_at', { ascending: false }),
      supabase.rpc('get_registered_users'),
      supabase.from('account_suspensions').select('id,user_id,ends_at,reason').order('ends_at', { ascending: false }),
    ]);
    if (accountsResult.error) {
      console.error('Could not load registered accounts:', accountsResult.error);
      if (!accountsQueryErrorShown.current) {
        accountsQueryErrorShown.current = true;
        toast.error(accountsResult.error.message);
      }
    } else {
      accountsQueryErrorShown.current = false;
      setAccounts((accountsResult.data ?? []) as RegisteredAccount[]);
    }
    if (restrictionsResult.error) {
      console.error('Could not load account restrictions:', restrictionsResult.error);
      if (!restrictionsQueryErrorShown.current) {
        restrictionsQueryErrorShown.current = true;
        toast.error(L('تعذّر تحميل قيود الحسابات. تأكد من تطبيق ترحيل إدارة المنصة.', 'Could not load account restrictions. Apply the platform administration migration.'));
      }
    } else {
      restrictionsQueryErrorShown.current = false;
      setAccountRestrictions((restrictionsResult.data ?? []) as AccountRestriction[]);
    }
    const { data, error } = doctorResult;
    if (error) {
      console.error('Could not load doctor verification requests:', error);
      const missingRpc = error.code === 'PGRST205' || /doctor_verification_requests/i.test(error.message);
      if (!doctorRpcErrorShown.current) {
        doctorRpcErrorShown.current = true;
        toast.error(missingRpc
          ? L('قاعدة البيانات تحتاج ترحيل سجل طلبات توثيق الطبيب: شغّل ملف 20261119180000_doctor_verification_history_notifications_rating.sql كاملًا.', 'Doctor verification history is missing. Run the full 20261119180000_doctor_verification_history_notifications_rating.sql migration.')
          : error.message);
      }
    } else {
      doctorRpcErrorShown.current = false;
      setDocs(((data ?? []) as Array<Record<string, unknown>>).map((request) => ({
        ...request,
        full_name: request.applicant_name,
        email: request.applicant_email,
        verification_status: request.status,
        is_verified: request.status === 'approved',
      })) as unknown as Doc[]);
    }

    if (identityResult.error) {
      console.error('Could not load identity verification requests:', identityResult.error);
      if (!identityQueryErrorShown.current) {
        identityQueryErrorShown.current = true;
        toast.error(L('تعذّر تحميل طلبات توثيق الهوية. شغّل ترحيل 20261119130000_admin_identity_application_visibility.sql كاملًا.', 'Could not load identity requests. Run the full 20261119130000_admin_identity_application_visibility.sql migration.'));
      }
      return false;
    }
    identityQueryErrorShown.current = false;

    const applications = (identityResult.data ?? []) as IdentityApplication[];
    const userIds = [...new Set(applications.map((application) => application.user_id))];
    if (userIds.length) {
      const doctorUserIds = applications.filter((application) => application.account_type === 'doctor').map((application) => application.user_id);
      const [profilesResult, doctorsResult] = await Promise.all([
        supabase.from('profiles').select('user_id, full_name, email').in('user_id', userIds),
        doctorUserIds.length
          ? supabase.from('doctors').select('*').in('user_id', doctorUserIds)
          : Promise.resolve({ data: [], error: null }),
      ]);
      const { data: profiles, error: profilesError } = profilesResult;
      if (profilesError) console.error('Could not load applicant profiles:', profilesError);
      const profileByUserId = new Map((profiles ?? []).map((profile) => [profile.user_id, profile] as const));
      if (doctorsResult.error) console.error('Could not load doctor application details:', doctorsResult.error);
      const doctorByUserId = new Map((doctorsResult.data ?? []).map((doctor) => [doctor.user_id, doctor] as const));
      setIdentityApplications(applications.map((application) => ({
        ...application,
        profile: profileByUserId.get(application.user_id),
        professional: doctorByUserId.get(application.user_id),
      })));
    } else {
      setIdentityApplications(applications);
    }

    if (reportsResult.error) {
      console.error('Could not load user reports:', reportsResult.error);
      if (!reportsQueryErrorShown.current) {
        reportsQueryErrorShown.current = true;
        const missingTable = reportsResult.error.code === 'PGRST205' || /user_reports/i.test(reportsResult.error.message);
        toast.error(missingTable
          ? L('قائمة البلاغات غير متاحة. شغّل ترحيل 20261201200000_user_reports_and_public_doctor_profiles.sql.', 'Reports are unavailable. Run the 20261201200000_user_reports_and_public_doctor_profiles.sql migration.')
          : reportsResult.error.message);
      }
      setReports([]);
    } else {
      reportsQueryErrorShown.current = false;
      const reportRows = reportsResult.data ?? [];
      const targetDoctorIds = [...new Set(reportRows.flatMap((report) => report.target_doctor_id ? [report.target_doctor_id] : []))];
      const reportDoctorsResult = targetDoctorIds.length
        ? await supabase.from('doctors').select('id, user_id, specialty, workplace_name').in('id', targetDoctorIds)
        : { data: [], error: null };
      if (reportDoctorsResult.error) console.error('Could not load report doctor details:', reportDoctorsResult.error);
      const reportDoctorById = new Map((reportDoctorsResult.data ?? []).map((doctor) => [doctor.id, doctor] as const));
      const reportProfileIds = [...new Set([
        ...reportRows.map((report) => report.reporter_id),
        ...reportRows.flatMap((report) => report.target_user_id ? [report.target_user_id] : []),
        ...(reportDoctorsResult.data ?? []).map((doctor) => doctor.user_id),
      ])];
      const reportProfilesResult = reportProfileIds.length
        ? await supabase.from('profiles').select('user_id, full_name').in('user_id', reportProfileIds)
        : { data: [], error: null };
      if (reportDoctorsResult.error || reportProfilesResult.error) {
        console.error('Could not load report target details:', reportDoctorsResult.error || reportProfilesResult.error);
        if (!reportDetailsErrorShown.current) {
          reportDetailsErrorShown.current = true;
          toast.error(L('تعذّر تحميل بعض بيانات أصحاب البلاغات أو أهدافها', 'Could not load some report account details'));
        }
      } else {
        reportDetailsErrorShown.current = false;
      }
      const reportProfileByUserId = new Map((reportProfilesResult.data ?? []).map((profile) => [profile.user_id, profile.full_name] as const));
      setReports(reportRows.map((report) => {
        const targetDoctor = report.target_doctor_id ? reportDoctorById.get(report.target_doctor_id) : undefined;
        const targetUserId = report.target_user_id ?? targetDoctor?.user_id;
        return {
          ...report,
          reporter_name: reportProfileByUserId.get(report.reporter_id) ?? null,
          target_name: targetUserId ? reportProfileByUserId.get(targetUserId) ?? null : null,
          target_specialty: targetDoctor?.specialty ?? null,
          target_workplace: targetDoctor?.workplace_name ?? null,
        };
      }));
    }
    return true;
  }, [L]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    let refreshTimer: number | undefined;

    const checkAdminAndLoad = async () => {
      const { data, error } = await supabase.rpc('has_role', { _user_id: user.id, _role: 'admin' });
      if (!active) return;
      if (error) {
        console.error('Could not verify administrator role:', error);
        setIsAdmin(false);
        return;
      }

      const admin = Boolean(data);
      setIsAdmin(admin);
      if (admin) {
        const loaded = await load();
        if (active && loaded) refreshTimer = window.setInterval(() => void load(), 20000);
      }
    };

    void checkAdminAndLoad();
    return () => {
      active = false;
      if (refreshTimer) window.clearInterval(refreshTimer);
    };
  }, [user, load]);

  useEffect(() => {
    const requestedTab = searchParams.get('tab');
    if (requestedTab && adminTabs.has(requestedTab)) setActiveTab(requestedTab);
  }, [searchParams]);

  const changeAdminTab = (value: string) => {
    setActiveTab(value);
    const nextParams = new URLSearchParams(searchParams);
    if (value === 'new') nextParams.delete('tab');
    else nextParams.set('tab', value);
    setSearchParams(nextParams, { replace: true });
  };

  const openCv = async (cv: string) => {
    if (/^https?:\/\//i.test(cv)) {
      window.open(cv, '_blank', 'noopener,noreferrer');
      return;
    }

    const path = cv.startsWith('storage:') ? cv.slice(8) : cv;
    const { data, error } = await supabase.storage.from('doctor-cvs').createSignedUrl(path, 600);
    if (error || !data) {
      toast.error(error?.message || L('تعذر فتح السيرة الذاتية', 'Could not open the CV'));
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const openIdentityDocument = async (path: string) => {
    const { data, error } = await supabase.storage.from('identity-documents').createSignedUrl(path, 300);
    if (error || !data) {
      toast.error(error?.message || L('تعذر فتح صورة البطاقة', 'Could not open ID image'));
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const openReportImage = async (path: string) => {
    const { data, error } = await supabase.storage.from('user-reports').createSignedUrl(path, 300);
    if (error || !data) {
      toast.error(error?.message || L('تعذر فتح الصورة المرفقة', 'Could not open the attached image'));
      return;
    }
    window.open(data.signedUrl, '_blank', 'noopener,noreferrer');
  };

  const reviewReport = async (report: UserReport, status: 'reviewing' | 'resolved' | 'dismissed') => {
    const notes = (reportNotes[report.id] ?? report.admin_notes ?? '').trim();
    if (notes.length > 5000) return toast.error(L('ملاحظات الإدارة لا تتجاوز 5000 حرفًا', 'Administrator notes are limited to 5000 characters'));
    setUpdatingReportId(report.id);
    try {
      const { error } = await supabase.rpc('review_user_report', {
        p_report_id: report.id,
        p_status: status,
        p_admin_notes: notes || null,
      });
      if (error) {
        toast.error(`${L('تعذّر تحديث البلاغ', 'Could not update the report')}: ${error.message}`);
        return;
      }
      toast.success(L('تم تحديث البلاغ', 'Report updated'));
      await load();
    } catch (error) {
      console.error('Could not update user report:', error);
      toast.error(error instanceof Error ? error.message : L('تعذّر تحديث البلاغ', 'Could not update the report'));
    } finally {
      setUpdatingReportId(null);
    }
  };

  const openExternalUrl = (url: string) => {
    if (!/^https?:\/\//i.test(url)) return toast.error(L('الرابط غير صالح', 'Invalid link'));
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  const decideIdentity = async (application: IdentityApplication, approve: boolean) => {
    const reason = (reasons[application.id] ?? '').trim();
    if (!approve && reason.length < 5) return toast.error(L('اكتب سبب الرفض أو المراجعة (5 أحرف على الأقل)', 'Write a rejection/review reason (at least 5 characters)'));
    const { error } = await supabase.from('identity_applications').update({
      status: approve ? 'approved' : 'rejected',
      rejection_reason: approve ? null : reason,
      reviewed_at: new Date().toISOString(),
    }).eq('id', application.id);
    if (error) return toast.error(`${L('تعذّر تحديث الطلب', 'Could not update request')}: ${error.message}`);
    toast.success(approve ? L('تم قبول توثيق الهوية', 'Identity verification approved') : L('تم رفض الطلب مع حفظ السبب', 'Request rejected with reason saved'));
    setReasons((current) => ({ ...current, [application.id]: '' }));
    await load();
  };

  const decide = async (id: string, approve: boolean) => {
    const reason = (reasons[id] ?? '').trim();
    if (!approve && reason.length < 5) return toast.error(L('اكتب سبب الرفض', 'Write the rejection reason'));
    const { error } = await supabase.rpc('review_doctor_verification_request', {
      _request_id: id,
      _approved: approve,
      _reason: approve ? null : reason,
    });
    if (error) return toast.error(`${L('تعذّر الحفظ', 'Could not save')}: ${error.message}`);
    toast.success(approve ? L('تمت الموافقة', 'Approved') : L('تم الرفض', 'Rejected'));
    load();
  };

  if (loading) return null;
  if (!user) return <Navigate to="/auth" replace />;
  if (isAdmin === false) return <Navigate to="/" replace />;

  const pending = docs.filter((d) => d.status === 'pending');
  const answered = docs.filter((d) => d.status === 'approved' || d.status === 'rejected');
  const pendingIdentity = identityApplications.filter((application) => application.status === 'pending');
  const answeredIdentity = identityApplications.filter((application) => application.status !== 'pending');
  const pendingReports = reports.filter((report) => report.status === 'pending');
  const filteredReports = reports.filter((report) => {
    const searchTerm = reportSearch.trim().toLocaleLowerCase();
    const matchesStatus = reportStatusFilter === 'all'
      || (reportStatusFilter === 'open' && ['pending', 'reviewing'].includes(report.status))
      || (reportStatusFilter === 'closed' && ['resolved', 'dismissed'].includes(report.status));
    const matchesSearch = !searchTerm
      || `${report.reporter_name ?? ''} ${report.target_name ?? ''} ${report.reason} ${report.target_specialty ?? ''} ${report.target_workplace ?? ''}`
        .toLocaleLowerCase()
        .includes(searchTerm);
    return matchesStatus && matchesSearch;
  });
  const visibleReports = filteredReports.slice(0, visibleReportCount);

  const renderIdentityCard = (application: IdentityApplication, actions: boolean) => (
    <Card key={application.id}>
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          {application.profile?.full_name || application.profile?.email || application.user_id}
          <Badge variant={application.status === 'approved' ? 'default' : application.status === 'rejected' ? 'destructive' : 'secondary'}>
            {application.status === 'approved' ? L('مقبول', 'Approved') : application.status === 'rejected' ? L('مرفوض', 'Rejected') : L('قيد المراجعة', 'Under review')}
          </Badge>
          <Badge variant="outline">{application.account_type === 'doctor' ? L('طبيب', 'Doctor') : L('مستخدم', 'User')}</Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {application.profile?.email && <p><b>{L('البريد', 'Email')}:</b> {application.profile.email}</p>}
        <p><b>{L('الرقم القومي', 'National ID')}:</b> {application.national_id}</p>
        <p><b>{L('المحافظة', 'Governorate')}:</b> {application.governorate}</p>
        <p><b>{L('عنوان السكن', 'Home address')}:</b> {application.home_address}</p>
        {application.professional && <div className="space-y-2 rounded-md border p-3">
          <p className="font-semibold">{L('بيانات الطبيب المهنية', 'Professional details')}</p>
          <p><b>{L('التخصص', 'Specialty')}:</b> {medicalSpecialties.find((specialty) => specialty.value === application.professional?.specialty)?.[L('labelAr', 'labelEn') as 'labelAr' | 'labelEn'] || application.professional.specialty}</p>
          {application.professional.workplace_name && <p><b>{application.professional.workplace_type === 'clinic' ? L('العيادة', 'Clinic') : L('المستشفى', 'Hospital')}:</b> {application.professional.workplace_name}</p>}
          {application.professional.workplace_address && <p><b>{L('عنوان جهة العمل', 'Workplace address')}:</b> {application.professional.workplace_address}</p>}
          {application.professional.bio && <p><b>{L('النبذة', 'Bio')}:</b> {application.professional.bio}</p>}
          {application.professional.ai_cv_review && <div className="text-muted-foreground"><b>{L('مراجعة السيرة', 'CV review')}:</b><AIResponse content={application.professional.ai_cv_review} className="mt-1" /></div>}
          <div className="flex flex-wrap gap-2">
            {application.professional.cv_url && <Button size="lg" variant="outline" onClick={() => openCv(application.professional!.cv_url!)}><FileText className="h-4 w-4 me-1" />{L('عرض ملف CV', 'View CV PDF')}</Button>}
            {application.professional.cv_link && <Button size="lg" variant="outline" onClick={() => openExternalUrl(application.professional!.cv_link!)}><LinkIcon className="h-4 w-4 me-1" />{L('رابط CV', 'CV link')}</Button>}
            {application.professional.portfolio_url && <Button size="lg" variant="outline" onClick={() => openExternalUrl(application.professional!.portfolio_url!)}><LinkIcon className="h-4 w-4 me-1" />{L('رابط إضافي', 'Portfolio link')}</Button>}
          </div>
        </div>}
        <div className="flex flex-wrap gap-2">
          <Button size="lg" variant="outline" onClick={() => openIdentityDocument(application.id_front_path)}>{L('عرض وجه البطاقة', 'View ID front')}</Button>
          <Button size="lg" variant="outline" onClick={() => openIdentityDocument(application.id_back_path)}>{L('عرض ظهر البطاقة', 'View ID back')}</Button>
        </div>
        {application.ai_review && <div className="rounded-md bg-muted p-3"><b>{L('مراجعة الذكاء الاصطناعي', 'AI review')}:</b><AIResponse content={application.ai_review} className="mt-1 text-muted-foreground" /></div>}
        {application.rejection_reason && <p className="text-destructive"><b>{L('سبب الرفض / المراجعة', 'Rejection / review reason')}:</b> {application.rejection_reason}</p>}
        {application.reviewed_at && <p className="text-muted-foreground">{L('تاريخ الرد', 'Reviewed')}: {new Date(application.reviewed_at).toLocaleString()}</p>}
        {actions && <>
          <Textarea placeholder={L('سبب الرفض', 'Reason for rejection')} value={reasons[application.id] ?? ''} onChange={(event) => setReasons({ ...reasons, [application.id]: event.target.value })} rows={2} />
          <div className="flex flex-wrap gap-2">
            <Button size="lg" onClick={() => decideIdentity(application, true)}><Check className="h-4 w-4 me-1" />{L('قبول التوثيق', 'Approve identity')}</Button>
            <Button size="lg" variant="destructive" onClick={() => decideIdentity(application, false)}><X className="h-4 w-4 me-1" />{L('رفض مع السبب', 'Reject with reason')}</Button>
          </div>
        </>}
      </CardContent>
    </Card>
  );

  const renderCard = (d: Doc, actions: boolean) => (
    <Card key={d.id}>
      <CardHeader className="pb-2">
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          {d.full_name || d.email || d.user_id}
          <Badge variant={d.is_verified ? 'default' : d.verification_status === 'rejected' ? 'destructive' : 'secondary'}>
            {d.is_verified ? L('موافق عليه', 'Approved') : d.verification_status === 'rejected' ? L('مرفوض', 'Rejected') : L('قيد المراجعة', 'Pending')}
          </Badge>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p><b>{L('التخصص', 'Specialty')}:</b> {medicalSpecialties.find((specialty) => specialty.value === d.specialty)?.[L('labelAr', 'labelEn') as 'labelAr' | 'labelEn'] || d.specialty}</p>
        {d.email && <p><b>{L('البريد', 'Email')}:</b> {d.email}</p>}
        {d.bio && <p className="text-muted-foreground">{d.bio}</p>}
        <div className="space-y-3 rounded-md border p-3">
            <p className="font-semibold">{L('بيانات التوثيق المقدمة', 'Submitted verification details')}</p>
            <p><b>{L('الرقم القومي', 'National ID')}:</b> {d.national_id}</p>
            <p><b>{L('المحافظة', 'Governorate')}:</b> {d.governorate}</p>
            <p><b>{L('عنوان السكن', 'Home address')}:</b> {d.home_address}</p>
            {d.workplace_name && <p><b>{d.workplace_type === 'clinic' ? L('جهة العمل: عيادة', 'Workplace: Clinic') : L('جهة العمل: مستشفى', 'Workplace: Hospital')}:</b> {d.workplace_name}</p>}
            {d.workplace_address && <p><b>{L('عنوان جهة العمل', 'Workplace address')}:</b> {d.workplace_address}</p>}
            <div className="flex flex-wrap gap-2">
              <Button size="lg" variant="outline" onClick={() => openIdentityDocument(d.id_front_path)}>{L('عرض وجه البطاقة', 'View ID front')}</Button>
              <Button size="lg" variant="outline" onClick={() => openIdentityDocument(d.id_back_path)}>{L('عرض ظهر البطاقة', 'View ID back')}</Button>
              {d.cv_link && <Button size="lg" variant="outline" onClick={() => openExternalUrl(d.cv_link!)}><LinkIcon className="h-4 w-4 me-1" />{L('رابط السيرة الذاتية', 'CV link')}</Button>}
            </div>
            {d.ai_identity_review && <div className="text-muted-foreground"><b>{L('مراجعة الهوية آلياً', 'AI identity review')}:</b><AIResponse content={d.ai_identity_review} className="mt-1" /></div>}
        </div>
        <div className="rounded-md bg-muted p-3">
          <b>{L('تقرير الفحص المبدئي', 'Preliminary review report')}:</b>
          {d.ai_cv_review
            ? <AIResponse content={d.ai_cv_review} className="mt-1 text-muted-foreground" />
            : <p className="mt-1 text-muted-foreground">{L('لا يوجد تقرير', 'No report')}</p>}
        </div>
        {d.rejection_reason && <p className="text-destructive"><b>{L('سبب الرفض', 'Rejection reason')}:</b> {d.rejection_reason}</p>}
        {d.reviewed_at && <p className="text-muted-foreground">{L('تاريخ الرد', 'Reviewed')}: {new Date(d.reviewed_at).toLocaleString()}</p>}
        <div className="flex flex-wrap gap-2">
          {d.cv_url && <Button size="lg" variant="outline" onClick={() => openCv(d.cv_url!)}><FileText className="h-4 w-4 me-1" />{L('عرض السيرة الذاتية', 'View CV')}</Button>}
        {d.portfolio_url && <Button size="lg" variant="outline" onClick={() => openExternalUrl(d.portfolio_url!)}><LinkIcon className="h-4 w-4 me-1" />{L('الرابط الإضافي', 'Extra link')}</Button>}
        </div>
        {actions && (
          <>
            <Textarea placeholder={L('سبب الرفض / ملاحظات', 'Rejection reason / notes')} value={reasons[d.id] ?? ''} onChange={(e) => setReasons({ ...reasons, [d.id]: e.target.value })} rows={2} />
            <div className="flex flex-wrap gap-2">
              <Button size="lg" onClick={() => decide(d.id, true)}><Check className="h-4 w-4 me-1" />{L('موافقة', 'Approve')}</Button>
              <Button size="lg" variant="destructive" onClick={() => decide(d.id, false)}><X className="h-4 w-4 me-1" />{L('رفض', 'Reject')}</Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );

  const renderReportCard = (report: UserReport) => {
    const statusLabel = report.status === 'pending'
      ? L('جديد', 'New')
      : report.status === 'reviewing'
        ? L('قيد المراجعة', 'Under review')
        : report.status === 'resolved'
          ? L('تمت المعالجة', 'Resolved')
          : L('مغلق', 'Dismissed');
    const statusVariant = report.status === 'resolved' ? 'default' : report.status === 'dismissed' ? 'destructive' : 'secondary';
    const targetLabel = report.target_type === 'doctor' ? L('طبيب', 'Doctor') : L('مستخدم', 'User');
    const notes = reportNotes[report.id] ?? report.admin_notes ?? '';
    const reportImagePath = report.image_path;

    return (
      <Card key={report.id}>
        <CardHeader className="pb-2">
          <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
            <Flag className="h-4 w-4 text-primary" />
            {L('بلاغ عن', 'Report about')} {targetLabel}: {report.target_name || report.target_doctor_id || report.target_user_id}
            <Badge variant={statusVariant}>{statusLabel}</Badge>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-sm">
          <p>
            <b>{L('مقدّم البلاغ', 'Reported by')}:</b> {report.reporter_name || report.reporter_id || L('تمت إزالة الهوية', 'Anonymized')}
          </p>
          {report.target_type === 'doctor' && (
            <div className="flex flex-wrap gap-2">
              {report.target_specialty && <Badge variant="outline">{medicalSpecialties.find((specialty) => specialty.value === report.target_specialty)?.[L('labelAr', 'labelEn') as 'labelAr' | 'labelEn'] || report.target_specialty}</Badge>}
              {report.target_workplace && <span className="text-muted-foreground">{report.target_workplace}</span>}
            </div>
          )}
          <p className="text-muted-foreground">
            {L('تاريخ الإرسال', 'Submitted')}: {new Date(report.created_at).toLocaleString(L('ar-EG', 'en-US'))}
          </p>
          <div className="rounded-md bg-muted p-3">
            <p className="mb-1 font-semibold">{L('تفاصيل الشكوى', 'Report details')}</p>
            <p className="whitespace-pre-wrap leading-6">{report.reason}</p>
          </div>
          {reportImagePath && (
            <Button size="sm" variant="outline" onClick={() => void openReportImage(reportImagePath)}>
              <ImageIcon className="me-2 h-4 w-4" />
              {L('عرض الصورة المرفقة', 'View attachment')}
            </Button>
          )}
          <Textarea
            value={notes}
            maxLength={5000}
            rows={3}
            placeholder={L('ملاحظات الإدارة (اختياري)', 'Administrator notes (optional)')}
            onChange={(event) => setReportNotes((current) => ({ ...current, [report.id]: event.target.value }))}
          />
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled={updatingReportId === report.id} onClick={() => void reviewReport(report, 'reviewing')}>
              {updatingReportId === report.id ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : <Clock className="me-2 h-4 w-4" />}
              {L('قيد المراجعة', 'Mark reviewing')}
            </Button>
            <Button size="sm" disabled={updatingReportId === report.id} onClick={() => void reviewReport(report, 'resolved')}>
              <Check className="me-2 h-4 w-4" />
              {L('تمت المعالجة', 'Resolve')}
            </Button>
            <Button size="sm" variant="destructive" disabled={updatingReportId === report.id} onClick={() => void reviewReport(report, 'dismissed')}>
              <X className="me-2 h-4 w-4" />
              {L('إغلاق البلاغ', 'Dismiss report')}
            </Button>
          </div>
        </CardContent>
      </Card>
    );
  };

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto px-4 py-24 max-w-4xl space-y-4">
        <h1 className="text-2xl font-bold">{L('لوحة الأدمن', 'Admin panel')}</h1>
        {isAdmin === null ? <Loader2 className="h-6 w-6 animate-spin mx-auto" /> : (
          <Tabs value={activeTab} onValueChange={changeAdminTab}>
            <TabsList className="flex h-auto w-full flex-wrap justify-start gap-1">
              <TabsTrigger value="new">{L('توثيق طبيب جديد', 'New doctor reviews')} ({pending.length})</TabsTrigger>
              <TabsTrigger value="done">{L('توثيق طبيب تم الرد عليه', 'Answered doctor reviews')} ({answered.length})</TabsTrigger>
              <TabsTrigger value="identity">{L('طلبات توثيق الهوية', 'Identity requests')} ({pendingIdentity.length})</TabsTrigger>
              <TabsTrigger value="reports">{L('البلاغات', 'Reports')} ({pendingReports.length})</TabsTrigger>
              <TabsTrigger value="bans">{L('الحظر', 'Bans')}</TabsTrigger>
              <TabsTrigger value="accounts">{L('الحسابات', 'Accounts')} ({accounts.length})</TabsTrigger>
              <TabsTrigger value="chats">{L('المحادثات', 'Chats')}</TabsTrigger>
              <TabsTrigger value="sessions">{L('الجلسات', 'Sessions')}</TabsTrigger>
              <TabsTrigger value="support">{L('الدعم', 'Support')}</TabsTrigger>
            </TabsList>
            <TabsContent value="bans"><ChatBansAdmin /></TabsContent>
            <TabsContent value="accounts" className="space-y-4">
              <AdminAccounts accounts={accounts} restrictions={accountRestrictions} refresh={load} />
            </TabsContent>
            <TabsContent value="chats" className="space-y-4">
              <AdminChatOversight mode="conversations" />
            </TabsContent>
            <TabsContent value="sessions" className="space-y-4">
              <AdminChatOversight mode="sessions" bookingId={searchParams.get('booking')} />
            </TabsContent>
            <TabsContent value="support" className="space-y-4">
              <Card>
                <CardContent className="flex flex-wrap items-center justify-between gap-3 p-5">
                  <p className="text-sm text-muted-foreground">{L('تواصل مع المستخدمين في مساحة دعم منفصلة عن المحادثات الطبية.', 'Contact users in a support space separate from medical conversations.')}</p>
                  <Button onClick={() => navigate('/support')}>{L('فتح صندوق الدعم', 'Open support inbox')}</Button>
                </CardContent>
              </Card>
            </TabsContent>
            <TabsContent value="identity" className="space-y-4">
              <Tabs defaultValue="user-pending" className="space-y-4">
                <TabsList className="grid h-auto w-full grid-cols-2 gap-1 sm:grid-cols-4">
                  <TabsTrigger value="user-pending">{L('مستخدمون جدد', 'New users')} ({pendingIdentity.filter((a) => a.account_type === 'user').length})</TabsTrigger>
                  <TabsTrigger value="doctor-pending">{L('أطباء جدد', 'New doctors')} ({pendingIdentity.filter((a) => a.account_type === 'doctor').length})</TabsTrigger>
                  <TabsTrigger value="user-answered">{L('مستخدمون تم الرد عليهم', 'Answered users')} ({answeredIdentity.filter((a) => a.account_type === 'user').length})</TabsTrigger>
                  <TabsTrigger value="doctor-answered">{L('أطباء تم الرد عليهم', 'Answered doctors')} ({answeredIdentity.filter((a) => a.account_type === 'doctor').length})</TabsTrigger>
                </TabsList>
                {(['user-pending', 'doctor-pending', 'user-answered', 'doctor-answered'] as const).map((tab) => {
                  const isPending = tab.endsWith('pending');
                  const accountType = tab.startsWith('doctor') ? 'doctor' : 'user';
                  const applications = (isPending ? pendingIdentity : answeredIdentity).filter((application) => application.account_type === accountType);
                  return <TabsContent key={tab} value={tab} className="space-y-4">
                    {applications.length === 0 ? <p className="text-muted-foreground">{L('لا توجد طلبات', 'No requests')}</p> : applications.map((application) => renderIdentityCard(application, isPending))}
                  </TabsContent>;
                })}
              </Tabs>
            </TabsContent>
            <TabsContent value="reports" className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_13rem]">
                <div className="relative">
                  <Flag className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                  <Input
                    className="ps-9"
                    value={reportSearch}
                    onChange={(event) => { setReportSearch(event.target.value); setVisibleReportCount(12); }}
                    placeholder={L('ابحث في البلاغات بالاسم أو التفاصيل', 'Search reports by name or details')}
                    aria-label={L('بحث في البلاغات', 'Search reports')}
                  />
                </div>
                <Select value={reportStatusFilter} onValueChange={(value) => { setReportStatusFilter(value); setVisibleReportCount(12); }}>
                  <SelectTrigger aria-label={L('تصفية البلاغات', 'Filter reports')}><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{L('كل البلاغات', 'All reports')}</SelectItem>
                    <SelectItem value="open">{L('مفتوحة', 'Open')}</SelectItem>
                    <SelectItem value="closed">{L('مغلقة', 'Closed')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <p className="text-sm text-muted-foreground">{L('عدد البلاغات', 'Reports')}: {filteredReports.length}</p>
              {visibleReports.length === 0
                ? <p className="text-muted-foreground">{L('لا توجد بلاغات مطابقة.', 'No matching reports.')}</p>
                : visibleReports.map(renderReportCard)}
              {visibleReportCount < filteredReports.length && (
                <div className="text-center">
                  <Button variant="outline" onClick={() => setVisibleReportCount((count) => count + 12)}>{L('إظهار المزيد', 'Show more')}</Button>
                </div>
              )}
            </TabsContent>
            <TabsContent value="new" className="space-y-4">
              {pending.length === 0 ? <p className="text-muted-foreground">{L('لا توجد طلبات', 'No requests')}</p> : pending.map((d) => renderCard(d, true))}
            </TabsContent>
            <TabsContent value="done" className="space-y-4">
              {answered.length === 0 ? <p className="text-muted-foreground">{L('لا توجد طلبات', 'No requests')}</p> : answered.map((d) => renderCard(d, false))}
            </TabsContent>
          </Tabs>
        )}
      </main>
    </div>
  );
};

export default AdminPage;
