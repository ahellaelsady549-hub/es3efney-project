import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.39.3";
import { GLOBAL_AI_RESPONSE_STYLE } from "../_shared/response-style.ts";

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

// Simple in-memory rate limiting
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
const RATE_LIMIT = 5; // requests per hour for personality tests
const RATE_WINDOW = 60 * 60 * 1000; // 1 hour in milliseconds

function checkRateLimit(userId: string): boolean {
  const now = Date.now();
  const userLimit = rateLimitMap.get(userId);
  
  if (!userLimit || now > userLimit.resetTime) {
    rateLimitMap.set(userId, { count: 1, resetTime: now + RATE_WINDOW });
    return true;
  }
  
  if (userLimit.count >= RATE_LIMIT) {
    return false;
  }
  
  userLimit.count++;
  return true;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  try {
    // Verify authentication
    const authHeader = req.headers.get('Authorization');
    if (!authHeader?.startsWith('Bearer ')) {
      return new Response(JSON.stringify({ error: 'غير مصرح. يرجى تسجيل الدخول.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseAnonKey, {
      global: { headers: { Authorization: authHeader } }
    });

    // Verify JWT and get user
    const token = authHeader.replace('Bearer ', '');
    const { data: claimsData, error: claimsError } = await supabase.auth.getUser(token);
    
    if (claimsError || !claimsData?.user) {
      return new Response(JSON.stringify({ error: 'جلسة غير صالحة. يرجى إعادة تسجيل الدخول.' }), {
        status: 401,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const userId = claimsData.user.id;

    // Check rate limit
    if (!checkRateLimit(userId)) {
      return new Response(JSON.stringify({ 
        analysis: 'تم تجاوز الحد المسموح. يمكنك إجراء 5 اختبارات في الساعة.' 
      }), {
        status: 429,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const { answers, score, categoryScores, suggestedDiseases } = await req.json();
    const LOVABLE_API_KEY = Deno.env.get('LOVABLE_API_KEY');

    if (!LOVABLE_API_KEY) {
      throw new Error('LOVABLE_API_KEY is not configured');
    }

    console.log('Calling AI for personality analysis, user:', userId);

    const systemPrompt = `أنت مساعد معلومات للصحة النفسية، ولست طبيباً أو أداة تشخيص. فسّر إجابات الاستبيان ومؤشراته بحذر، ولا تربطها باضطراب مؤكد أو تدّعِ أنها تشخيص وفق DSM-5. قدّم معلومات عامة داعمة وخطوات عناية ذاتية آمنة، ووضّح متى تفيد مراجعة مختص. إذا ظهرت مؤشرات خطر إيذاء النفس، شجّع على طلب مساعدة فورية من شخص موثوق أو الطوارئ المصرية 123. اكتب بالعربية الفصحى السهلة، بوضوح وتعاطف، وبنقاط قصيرة عند الحاجة.\n\n${GLOBAL_AI_RESPONSE_STYLE}`;

    const userPrompt = `قم بتحليل نفسي شامل ودقيق لهذه النتائج:

📊 النتيجة الإجمالية: ${score}% من مؤشرات القلق النفسي

📝 تفاصيل الإجابات:
${answers}

📈 تحليل الفئات:
${Object.entries(categoryScores).map(([cat, val]) => `- ${cat}: ${(val as number).toFixed(1)}/4`).join('\n')}

🔍 مؤشرات مقترحة آلياً وليست تشخيصاً: ${suggestedDiseases.join('، ')}

قدّم تحليلاً موجزاً ومفيداً يتضمن:

1️⃣ التقييم العام للمؤشرات:
• وصف حذر لما تشير إليه الإجابات
• نقاط القوة والمجالات التي قد تستفيد من اهتمام

2️⃣ أنماط قد تظهر من الإجابات:
• أفكار أو مشاعر أو سلوكيات متكررة، دون افتراضات تتجاوز البيانات

3️⃣ تفسير مبسط:
• اشرح حدود هذا الاستبيان وأن المؤشرات لا تثبت وجود اضطراب

4️⃣ خطوات عملية آمنة:
• عادات أو تمارين عامة غير بديلة عن الرعاية المتخصصة

5️⃣ متى تطلب مساعدة مختص:
• علامات تستدعي تقييماً مهنياً، مع تنبيه طوارئ واضح عند وجود خطر مباشر

استخدم عناوين قصيرة تبدأ بإيموجي مناسبة. لا تستخدم علامات النجمة أو رموز عناوين Markdown أو هاشتاجات، ولا تضف مقدمة أو خاتمة مكررة.`;

    const response = await fetch('https://ai.gateway.lovable.dev/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${LOVABLE_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model: 'openai/gpt-5.6-sol',
        reasoning_effort: 'none',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt }
        ],
      }),
    });

    if (!response.ok) {
      console.error('AI API error:', response.status);
      if (response.status === 429) {
        return new Response(JSON.stringify({ 
          analysis: 'عذراً، الخدمة مشغولة حالياً. يرجى المحاولة لاحقاً.' 
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      if (response.status === 402) {
        return new Response(JSON.stringify({ 
          analysis: 'عذراً، يرجى المحاولة لاحقاً.' 
        }), {
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        });
      }
      throw new Error(`AI API error: ${response.status}`);
    }

    const data = await response.json();
    const analysis = data.choices?.[0]?.message?.content || 'تعذر إجراء التحليل. يرجى المحاولة مرة أخرى.';

    console.log('AI analysis completed for user:', userId);

    return new Response(JSON.stringify({ analysis }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });

  } catch (error) {
    console.error('Error in personality-test-analysis:', error);
    return new Response(JSON.stringify({ 
      error: error instanceof Error ? error.message : 'Unknown error',
      analysis: 'تعذر إجراء التحليل بالذكاء الاصطناعي. النتائج المعروضة مبنية على إجاباتك فقط.'
    }), {
      status: 200,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }
});
