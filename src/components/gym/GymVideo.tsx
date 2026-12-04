import { LinkifiedText } from '@/components/SourceLinks';
import { useEffect, useRef, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from 'sonner';
import { Video, Loader2, Upload } from 'lucide-react';
import { supabase } from '@/integrations/supabase/client';
import type { Database } from '@/integrations/supabase/types';
import { useAuth } from '@/contexts/AuthContext';
import { useLanguage } from '@/contexts/LanguageContext';

type GymVideoAnalysis = Pick<Database['public']['Tables']['gym_video_analyses']['Row'], 'id' | 'exercise_name' | 'analysis'>;

/** Extract evenly spaced frames from a local video file as JPEG data URLs. */
async function extractFrames(file: File, count = 5): Promise<string[]> {
  const url = URL.createObjectURL(file);
  const video = document.createElement('video');
  video.muted = true;
  video.playsInline = true;
  video.preload = 'auto';

  try {
    await new Promise<void>((resolve, reject) => {
      const timeout = window.setTimeout(() => reject(new Error('VIDEO_LOAD_TIMEOUT')), 15000);
      video.onloadedmetadata = () => {
        window.clearTimeout(timeout);
        resolve();
      };
      video.onerror = () => {
        window.clearTimeout(timeout);
        const errorCode = video.error?.code;
        reject(new Error(errorCode === 3 || errorCode === 4 ? 'VIDEO_FORMAT_UNSUPPORTED' : 'VIDEO_READ_FAILED'));
      };
      video.src = url;
      video.load();
    });

    if (!video.videoWidth || !video.videoHeight || !Number.isFinite(video.duration) || video.duration <= 0) {
      throw new Error('VIDEO_INVALID');
    }

    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 640 / video.videoWidth);
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('VIDEO_CANVAS_UNAVAILABLE');
    const frames: string[] = [];

    for (let i = 0; i < count; i++) {
      const t = (video.duration * (i + 0.5)) / count;
      await new Promise<void>((resolve, reject) => {
        const cleanup = () => {
          window.clearTimeout(timeout);
          video.removeEventListener('seeked', onSeeked);
          video.removeEventListener('error', onError);
        };
        const finish = (error?: Error) => {
          cleanup();
          if (error) reject(error);
          else resolve();
        };
        const timeout = window.setTimeout(() => finish(new Error('VIDEO_SEEK_TIMEOUT')), 15000);
        const onSeeked = () => finish();
        const onError = () => finish(new Error(video.error?.code === 3 || video.error?.code === 4 ? 'VIDEO_FORMAT_UNSUPPORTED' : 'VIDEO_READ_FAILED'));
        video.addEventListener('seeked', onSeeked, { once: true });
        video.addEventListener('error', onError, { once: true });
        try {
          video.currentTime = Math.min(t, Math.max(0, video.duration - 0.05));
        } catch {
          finish(new Error('VIDEO_SEEK_FAILED'));
        }
      });
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      frames.push(canvas.toDataURL('image/jpeg', 0.7));
    }

    return frames;
  } finally {
    video.pause();
    video.removeAttribute('src');
    video.load();
    URL.revokeObjectURL(url);
  }
}

export const GymVideo = () => {
  const { user } = useAuth();
  const { L } = useLanguage();
  const [exercise, setExercise] = useState('');
  const [loading, setLoading] = useState(false);
  const [analysis, setAnalysis] = useState('');
  const [history, setHistory] = useState<GymVideoAnalysis[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);

  const loadHistory = async () => {
    if (!user) return;
    const { data } = await supabase
      .from('gym_video_analyses').select('*')
      .eq('user_id', user.id).order('created_at', { ascending: false }).limit(5);
    setHistory(data ?? []);
  };

  useEffect(() => { loadHistory(); }, [user]);

  const handleVideo = async (file: File) => {
    if (!user) return;
    if (!exercise.trim()) { toast.error(L('اكتب اسم التمرين أولاً','Type the exercise name first')); return; }
    if (file.size > 60 * 1024 * 1024) { toast.error(L('حجم الفيديو كبير (الحد 60 ميجا)','Video too large (60 MB limit)')); return; }

    setLoading(true);
    setAnalysis('');
    let videoPath: string | null = null;
    try {
      const frames = await extractFrames(file);

      const ext = file.name.split('.').pop() || 'mp4';
      const path = `${user.id}/${Date.now()}.${ext}`;
      const { error: upErr } = await supabase.storage.from('gym-videos').upload(path, file, {
        contentType: file.type || 'video/mp4',
      });
      if (!upErr) videoPath = path;

      const { data, error } = await supabase.functions.invoke('gym-video-analyze', {
        body: { exerciseName: exercise, frames },
      });
      if (error) throw error;
      if (data?.error) throw new Error(data.error);

      setAnalysis(data.analysis);
      await supabase.from('gym_video_analyses').insert({
        user_id: user.id, exercise_name: exercise, video_path: videoPath, analysis: data.analysis,
      });
      loadHistory();
      toast.success(L('تم تحليل التمرين','Workout analyzed'));
    } catch (error: unknown) {
      const errorCode = error instanceof Error ? error.message : '';
      const videoReadError = errorCode === 'VIDEO_FORMAT_UNSUPPORTED'
        ? L('صيغة أو ترميز الفيديو غير مدعوم في المتصفح. جرّب تحويله إلى MP4 بترميز H.264.','This video codec is not supported by your browser. Try converting it to MP4 with H.264 encoding.')
        : errorCode === 'VIDEO_LOAD_TIMEOUT' || errorCode === 'VIDEO_SEEK_TIMEOUT'
          ? L('استغرق تجهيز الفيديو وقتًا طويلًا. جرّب مقطعًا أقصر أو أعد المحاولة.','Preparing the video took too long. Try a shorter clip or retry.')
          : errorCode.startsWith('VIDEO_')
            ? L('تعذّر فتح الفيديو أو استخراج لقطاته. تأكد من إمكانية تشغيله على جهازك ثم أعد المحاولة.','The video could not be opened or its frames extracted. Confirm it plays on your device, then try again.')
            : null;
      toast.error(videoReadError || (error instanceof Error ? error.message : L('تعذّر تحليل الفيديو','Could not analyze the video')));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-lg">
            <Video className="h-5 w-5 text-primary" />
            {L('ارفع فيديو التمرين وسنحلل أدائك','Upload your workout video and get a form review')}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            className="h-12 text-base"
            placeholder={L('اسم التمرين (مثال: سكوات خلفي)','Exercise name (e.g. back squat)')}
            value={exercise}
            onChange={(e) => setExercise(e.target.value)}
          />
          <Button
            size="lg"
            onClick={() => fileRef.current?.click()}
            disabled={loading}
            className="h-14 w-full gap-2 bg-gradient-medical text-base font-bold shadow-lg active:scale-[0.98]"
          >
            {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <Upload className="h-5 w-5" />}
            {loading ? L('جاري التحليل...','Analyzing...') : L('ارفع فيديو التمرين للتحليل','Upload workout video for review')}
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="video/*"
            className="hidden"
            onChange={(e) => { const f = e.target.files?.[0]; if (f) handleVideo(f); e.target.value = ''; }}
          />
          <p className="text-xs text-muted-foreground">
            {L('يتم استخراج لقطات من الفيديو وتحليلها. الفيديو محفوظ بشكل خاص لك فقط.','Frames are extracted from the video and reviewed. Your video stays private to you.')}
          </p>
          {analysis && (
            <div className="rounded-lg border border-border p-4 text-sm whitespace-pre-wrap"><LinkifiedText text={analysis} /></div>
          )}
        </CardContent>
      </Card>

      {history.length > 0 && (
        <Card>
          <CardHeader><CardTitle className="text-lg">{L('تحليلاتي السابقة','My previous reviews')}</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {history.map((h) => (
              <div key={h.id} className="rounded-md bg-muted/40 p-3 text-sm">
                <b>{h.exercise_name}</b>
                <p className="mt-1 whitespace-pre-wrap text-muted-foreground">{h.analysis}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
