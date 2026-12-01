import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { Navigate, useSearchParams } from 'react-router-dom';
import { BriefcaseMedical, Flag, ImagePlus, Loader2, Search, X } from 'lucide-react';
import { toast } from 'sonner';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Footer } from '@/components/Footer';
import { Header } from '@/components/Header';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';
import { medicalSpecialties } from '@/data/specialties';
import { supabase } from '@/integrations/supabase/client';

type ReportTargetType = 'user' | 'doctor';
type ReportableUser = { user_id: string; full_name: string; avatar_url: string | null };
type ReportableDoctor = {
  id: string;
  user_id: string;
  specialty: string;
  bio: string | null;
  workplace_type: string | null;
  workplace_name: string | null;
  rating: number | null;
  rating_count: number;
  is_verified: boolean;
  full_name: string | null;
  avatar_url: string | null;
};

const imageExtensions: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const ReportPage = () => {
  const { user, loading: authLoading } = useAuth();
  const { L } = useLanguage();
  const [searchParams] = useSearchParams();
  const requestedType = searchParams.get('type') === 'doctor' ? 'doctor' : 'user';
  const requestedDoctorId = searchParams.get('target');
  const [targetType, setTargetType] = useState<ReportTargetType>(requestedType);
  const [userQuery, setUserQuery] = useState('');
  const [userResults, setUserResults] = useState<ReportableUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<ReportableUser | null>(null);
  const [doctors, setDoctors] = useState<ReportableDoctor[]>([]);
  const [doctorQuery, setDoctorQuery] = useState('');
  const [selectedDoctor, setSelectedDoctor] = useState<ReportableDoctor | null>(null);
  const [isLoadingUsers, setIsLoadingUsers] = useState(false);
  const [isLoadingDoctors, setIsLoadingDoctors] = useState(true);
  const requestedDoctorResolved = useRef(false);
  const [reason, setReason] = useState('');
  const [image, setImage] = useState<File | null>(null);
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const imageInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!image) {
      setImagePreview(null);
      return;
    }
    const previewUrl = URL.createObjectURL(image);
    setImagePreview(previewUrl);
    return () => URL.revokeObjectURL(previewUrl);
  }, [image]);

  useEffect(() => {
    if (!user) return;
    let active = true;
    const loadDoctors = async () => {
      setIsLoadingDoctors(true);
      const { data, error } = await supabase.rpc('get_doctor_profiles_public');
      if (!active) return;
      if (error) {
        console.error('Could not load doctors for reports:', error);
        toast.error(L('تعذّر تحميل قائمة الأطباء', 'Could not load the doctor list'));
      } else {
        setDoctors(data ?? []);
      }
      setIsLoadingDoctors(false);
    };
    void loadDoctors();
    return () => { active = false; };
  }, [user, L]);

  useEffect(() => {
    if (requestedDoctorResolved.current || !requestedDoctorId || targetType !== 'doctor' || isLoadingDoctors) return;
    const requestedDoctor = doctors.find((doctor) => doctor.id === requestedDoctorId);
    if (requestedDoctor) setSelectedDoctor(requestedDoctor);
    requestedDoctorResolved.current = true;
  }, [doctors, isLoadingDoctors, requestedDoctorId, targetType]);

  useEffect(() => {
    const query = userQuery.trim();
    if (!user || query.length < 2) {
      setUserResults([]);
      setIsLoadingUsers(false);
      return;
    }

    let active = true;
    const timer = window.setTimeout(async () => {
      setIsLoadingUsers(true);
      const { data, error } = await supabase.rpc('get_reportable_users', { p_search: query });
      if (!active) return;
      if (error) {
        console.error('Could not search reportable users:', error);
        toast.error(L('تعذّر البحث عن المستخدمين', 'Could not search users'));
        setUserResults([]);
      } else {
        setUserResults(data ?? []);
      }
      setIsLoadingUsers(false);
    }, 250);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [user, userQuery, L]);

  const matchingDoctors = useMemo(() => {
    const query = doctorQuery.trim().toLocaleLowerCase();
    if (query.length < 2) return [];
    return doctors.filter((doctor) =>
      `${doctor.full_name ?? ''} ${doctor.specialty} ${doctor.workplace_name ?? ''}`
        .toLocaleLowerCase()
        .includes(query),
    ).slice(0, 25);
  }, [doctorQuery, doctors]);

  const getSpecialtyLabel = (value: string) => {
    const specialty = medicalSpecialties.find((item) => item.value === value);
    return specialty ? L(specialty.labelAr, specialty.labelEn) : value;
  };

  const chooseTargetType = (value: string) => {
    const nextType: ReportTargetType = value === 'doctor' ? 'doctor' : 'user';
    setTargetType(nextType);
    setSelectedUser(null);
    setSelectedDoctor(null);
    setUserQuery('');
    setDoctorQuery('');
  };

  const handleImageChange = (file?: File) => {
    if (!file) {
      setImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      return;
    }
    if (!imageExtensions[file.type] || file.size > 5 * 1024 * 1024) {
      if (imageInputRef.current) imageInputRef.current.value = '';
      toast.error(L('اختر صورة JPG أو PNG أو WEBP بحجم لا يتجاوز 5 ميجابايت', 'Choose a JPG, PNG, or WEBP image up to 5 MB'));
      return;
    }
    setImage(file);
  };

  const submitReport = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!user) return;
    const trimmedReason = reason.trim();
    if (trimmedReason.length < 10) {
      toast.error(L('اكتب تفاصيل الشكوى (10 أحرف على الأقل)', 'Enter report details (at least 10 characters)'));
      return;
    }
    if (trimmedReason.length > 2000) {
      toast.error(L('الحد الأقصى للشكوى 2000 حرف', 'The report is limited to 2000 characters'));
      return;
    }
    if (targetType === 'user' && !selectedUser) {
      toast.error(L('اختر المستخدم المطلوب الإبلاغ عنه', 'Select the user you want to report'));
      return;
    }
    if (targetType === 'doctor' && !selectedDoctor) {
      toast.error(L('اختر الطبيب المطلوب الإبلاغ عنه', 'Select the doctor you want to report'));
      return;
    }

    setIsSubmitting(true);
    let uploadedPath: string | null = null;
    try {
      if (image) {
        const path = `${user.id}/${crypto.randomUUID()}.${imageExtensions[image.type]}`;
        const { error: uploadError } = await supabase.storage
          .from('user-reports')
          .upload(path, image, { contentType: image.type, cacheControl: '3600', upsert: false });
        if (uploadError) throw uploadError;
        uploadedPath = path;
      }

      const { data, error } = await supabase.rpc('create_user_report', {
        p_target_type: targetType,
        p_target_user_id: targetType === 'user' ? selectedUser?.user_id ?? null : null,
        p_target_doctor_id: targetType === 'doctor' ? selectedDoctor?.id ?? null : null,
        p_reason: trimmedReason,
        p_image_path: uploadedPath,
      });
      if (error) throw error;
      if (!data) throw new Error(L('لم يتم تأكيد حفظ البلاغ', 'The report could not be confirmed as saved'));

      toast.success(L('تم إرسال البلاغ إلى إدارة المنصة', 'Your report was sent to the platform administrators'));
      setReason('');
      setImage(null);
      if (imageInputRef.current) imageInputRef.current.value = '';
      setSelectedUser(null);
      setSelectedDoctor(null);
      setUserQuery('');
      setDoctorQuery('');
    } catch (error) {
      if (uploadedPath) {
        const { error: cleanupError } = await supabase.storage.from('user-reports').remove([uploadedPath]);
        if (cleanupError) console.error('Could not remove an unlinked report image:', cleanupError);
      }
      console.error('Could not submit user report:', error);
      toast.error(error instanceof Error ? error.message : L('تعذّر إرسال البلاغ', 'Could not submit the report'));
    } finally {
      setIsSubmitting(false);
    }
  };

  if (authLoading) {
    return <div className="flex min-h-screen items-center justify-center"><Loader2 className="h-8 w-8 animate-spin text-primary" /></div>;
  }
  if (!user) return <Navigate to="/auth" replace />;

  const selectedTarget = targetType === 'user' ? selectedUser : selectedDoctor;

  return (
    <div className="min-h-screen bg-background">
      <Header />
      <main className="container mx-auto max-w-3xl px-4 py-10">
        <Card>
          <CardHeader>
            <div className="flex items-center gap-3">
              <span className="rounded-full bg-primary/10 p-3 text-primary"><Flag className="h-6 w-6" /></span>
              <div>
                <CardTitle>{L('الإبلاغ عن مستخدم أو طبيب', 'Report a user or doctor')}</CardTitle>
                <CardDescription className="mt-1">{L('اختر الحساب واكتب تفاصيل الشكوى، وستراجعها إدارة المنصة.', 'Select an account and describe the issue. Platform administrators will review it.')}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <form onSubmit={submitReport}>
              <fieldset disabled={isSubmitting} className="space-y-6">
              <div className="space-y-2">
                <Label htmlFor="report-target-type">{L('نوع البلاغ', 'Report about')}</Label>
                <Select value={targetType} onValueChange={chooseTargetType}>
                  <SelectTrigger id="report-target-type"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="user">{L('مستخدم', 'User')}</SelectItem>
                    <SelectItem value="doctor">{L('طبيب', 'Doctor')}</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {selectedTarget ? (
                <div className="flex items-center justify-between gap-3 rounded-lg border p-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <Avatar>
                      <AvatarImage src={selectedTarget.avatar_url ?? ''} />
                      <AvatarFallback>{selectedTarget.full_name?.charAt(0) || L('؟', '?')}</AvatarFallback>
                    </Avatar>
                    <div className="min-w-0">
                      <p className="truncate font-medium">
                        {targetType === 'doctor' ? `${L('د. ', 'Dr. ')}${selectedTarget.full_name || L('طبيب', 'Doctor')}` : selectedTarget.full_name}
                      </p>
                      {targetType === 'doctor' && (
                        <div className="mt-1 flex flex-wrap items-center gap-2">
                          <Badge variant="secondary">{getSpecialtyLabel(selectedDoctor.specialty)}</Badge>
                          {selectedDoctor.workplace_name && (
                            <span className="flex items-center gap-1 text-xs text-muted-foreground">
                              <BriefcaseMedical className="h-3 w-3" />
                              {selectedDoctor.workplace_name}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                  <Button type="button" variant="ghost" size="icon" aria-label={L('إزالة الاختيار','Clear selection')} onClick={() => {
                    if (targetType === 'user') setSelectedUser(null);
                    else setSelectedDoctor(null);
                  }}>
                    <X className="h-4 w-4" />
                  </Button>
                </div>
              ) : targetType === 'user' ? (
                <div className="space-y-2">
                  <Label htmlFor="report-user-search">{L('ابحث عن المستخدم بالاسم', 'Search for a user by name')}</Label>
                  <div className="relative">
                    <Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="report-user-search" className="ps-9" value={userQuery} onChange={(event) => setUserQuery(event.target.value)} placeholder={L('اكتب حرفين على الأقل', 'Type at least two characters')} />
                  </div>
                  {isLoadingUsers && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
                  {userResults.length > 0 && (
                    <div className="max-h-60 space-y-1 overflow-y-auto rounded-lg border p-2" role="listbox" aria-label={L('نتائج المستخدمين','User search results')}>
                      {userResults.map((item) => (
                        <button key={item.user_id} type="button" className="flex w-full items-center gap-3 rounded-md p-2 text-start hover:bg-muted" onClick={() => setSelectedUser(item)}>
                          <Avatar className="h-9 w-9"><AvatarImage src={item.avatar_url ?? ''} /><AvatarFallback>{item.full_name.charAt(0)}</AvatarFallback></Avatar>
                          <span>{item.full_name}</span>
                        </button>
                      ))}
                    </div>
                  )}
                  {userQuery.trim().length >= 2 && !isLoadingUsers && userResults.length === 0 && (
                    <p className="text-sm text-muted-foreground">{L('لم يتم العثور على مستخدم بهذا الاسم','No matching users found')}</p>
                  )}
                </div>
              ) : (
                <div className="space-y-2">
                  <Label htmlFor="report-doctor-search">{L('ابحث عن الطبيب بالاسم أو التخصص أو جهة العمل', 'Search by doctor name, specialty, or workplace')}</Label>
                  <div className="relative">
                    <Search className="absolute start-3 top-3 h-4 w-4 text-muted-foreground" />
                    <Input id="report-doctor-search" className="ps-9" value={doctorQuery} onChange={(event) => setDoctorQuery(event.target.value)} placeholder={L('اكتب حرفين على الأقل', 'Type at least two characters')} />
                  </div>
                  {isLoadingDoctors && <Loader2 className="h-5 w-5 animate-spin text-primary" />}
                  {matchingDoctors.length > 0 && (
                    <div className="max-h-60 space-y-1 overflow-y-auto rounded-lg border p-2" role="listbox" aria-label={L('نتائج الأطباء','Doctor search results')}>
                      {matchingDoctors.map((doctor) => (
                        <button key={doctor.id} type="button" className="flex w-full items-center gap-3 rounded-md p-2 text-start hover:bg-muted" onClick={() => setSelectedDoctor(doctor)}>
                          <Avatar className="h-9 w-9"><AvatarImage src={doctor.avatar_url ?? ''} /><AvatarFallback>{doctor.full_name?.charAt(0) || L('د','D')}</AvatarFallback></Avatar>
                          <span className="min-w-0 flex-1">
                            <span className="block truncate font-medium">{L('د. ', 'Dr. ')}{doctor.full_name || L('طبيب', 'Doctor')}</span>
                            <span className="block truncate text-xs text-muted-foreground">{getSpecialtyLabel(doctor.specialty)}{doctor.workplace_name ? ` · ${doctor.workplace_name}` : ''}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                  {!isLoadingDoctors && doctorQuery.trim().length >= 2 && matchingDoctors.length === 0 && (
                    <p className="text-sm text-muted-foreground">{L('لم يتم العثور على طبيب بهذا البحث','No matching doctors found')}</p>
                  )}
                </div>
              )}

              <div className="space-y-2">
                <Label htmlFor="report-reason">{L('تفاصيل الشكوى', 'Report details')}</Label>
                <Textarea id="report-reason" value={reason} onChange={(event) => setReason(event.target.value)} maxLength={2000} minLength={10} rows={6} placeholder={L('اشرح ما حدث بوضوح (10 أحرف على الأقل)', 'Describe what happened (at least 10 characters)')} required />
                <p className="text-end text-xs text-muted-foreground">{reason.length}/2000</p>
              </div>

              <div className="space-y-2">
                <Label htmlFor="report-image">{L('صورة مرفقة (اختياري)', 'Attach an image (optional)')}</Label>
                <Input ref={imageInputRef} id="report-image" type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => handleImageChange(event.target.files?.[0])} />
                <p className="text-xs text-muted-foreground">{L('JPG أو PNG أو WEBP، بحد أقصى 5 ميجابايت. لا يطلع على المرفق إلا المبلّغ والإدارة.', 'JPG, PNG, or WEBP up to 5 MB. Only you and administrators can access the attachment.')}</p>
                {image && imagePreview && (
                  <div className="flex items-start gap-3 rounded-lg border p-3">
                    <img src={imagePreview} alt={L('معاينة الصورة المرفقة','Attached image preview')} className="h-20 w-20 rounded-md object-cover" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm">{image.name}</p>
                      <p className="text-xs text-muted-foreground">{(image.size / 1024 / 1024).toFixed(2)} MB</p>
                    </div>
                    <Button type="button" variant="ghost" size="icon" aria-label={L('إزالة الصورة','Remove image')} onClick={() => handleImageChange()}>
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                )}
              </div>

              <Button type="submit" className="w-full" disabled={isSubmitting || !selectedTarget}>
                {isSubmitting ? <Loader2 className="me-2 h-4 w-4 animate-spin" /> : <ImagePlus className="me-2 h-4 w-4" />}
                {isSubmitting ? L('جارٍ إرسال البلاغ...', 'Submitting report...') : L('إرسال البلاغ', 'Submit report')}
              </Button>
              </fieldset>
            </form>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default ReportPage;
