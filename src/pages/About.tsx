import { firstAidAcademyLessonCount } from "@/data/firstAidPracticeLessons";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { Heart, Stethoscope, Brain, Cross, Users, Target, Award } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { UserCheck } from "lucide-react";
import { AnimatedCounter } from "@/components/AnimatedCounter";

const About = () => {
  const { L } = useLanguage();
  const [live, setLive] = useState<{ users: number; doctors: number } | null>(null);
  useEffect(() => {
    supabase.rpc('get_public_stats').then(({ data }) => { if (data) setLive(data as unknown as { users: number; doctors: number }); });
  }, []);
  const stats = [
    { icon: Users, count: live?.users ?? '…', label: L("مستخدم مسجل", "registered users"), color: "text-primary", bgColor: "bg-primary/10" },
    { icon: UserCheck, count: live?.doctors ?? '…', label: L("طبيب معتمد", "verified doctors"), color: "text-primary", bgColor: "bg-primary/10" },
    {
      icon: Stethoscope,
      count: 450,
      label: L("مرض جسدي مستهدف", "target physical diseases"),
      color: "text-blue-500",
      bgColor: "bg-blue-500/10"
    },
    {
      icon: Cross,
      count: 1450,
      label: L("خيار علاج ورعاية مستهدف", "target treatment and care options"),
      color: "text-green-500",
      bgColor: "bg-green-500/10"
    },
    {
      icon: Heart,
      count: firstAidAcademyLessonCount,
      label: L("درس وتمرين إسعاف أولي", "first-aid lessons and scenarios"),
      color: "text-red-500",
      bgColor: "bg-red-500/10"
    },
    {
      icon: Brain,
      count: 200,
      label: L("مرض نفسي مستهدف", "target mental health conditions"),
      color: "text-purple-500",
      bgColor: "bg-purple-500/10"
    }
  ];

  return (
    <div className="min-h-screen bg-background">
      <Header />
      
      <main className="container mx-auto px-4 py-12">
        {/* Hero Section */}
        <div className="text-center mb-16">
          <h1 className="text-4xl md:text-5xl font-bold text-foreground mb-6">
            {L('من نحن', 'About Us')}
          </h1>
          <p className="text-xl text-muted-foreground max-w-3xl mx-auto leading-relaxed">
            {L('إسعفني هو منصة صحية شاملة مصممة خصيصاً لخدمة المجتمع المصري، نقدم معلومات طبية موثوقة وإرشادات للإسعافات الأولية والصحة النفسية.', 'Es3efny is a comprehensive health platform designed specifically to serve the Egyptian community, providing reliable medical information and guidance on first aid and mental health.')}
          </p>
        </div>

        {/* Statistics Section */}
        <div className="mb-16">
          <h2 className="text-3xl font-bold text-center text-foreground mb-10">
            {L('إحصائيات الموقع', 'Site Statistics')}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6">
            {stats.map((stat, index) => (
              <div 
                key={index}
                className="bg-card border border-border rounded-2xl p-6 text-center hover:shadow-lg transition-all duration-300 hover:-translate-y-1"
              >
                <div className={`w-16 h-16 ${stat.bgColor} rounded-full flex items-center justify-center mx-auto mb-4`}>
                  <stat.icon className={`w-8 h-8 ${stat.color}`} />
                </div>
                <div className="text-4xl font-bold text-foreground mb-2">
                  {typeof stat.count === "number" ? <AnimatedCounter value={stat.count} /> : stat.count}
                </div>
                <div className="text-muted-foreground font-medium">{stat.label}</div>
              </div>
            ))}
          </div>
        </div>

        {/* Mission Section */}
        <div className="grid md:grid-cols-3 gap-8 mb-16">
          <div className="bg-card border border-border rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Target className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-3">{L('رسالتنا', 'Our Mission')}</h3>
            <p className="text-muted-foreground">
              {L('توفير معلومات صحية موثوقة وسهلة الوصول لكل مواطن مصري', 'Providing reliable and accessible health information to every Egyptian citizen')}
            </p>
          </div>
          
          <div className="bg-card border border-border rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Users className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-3">{L('من نخدم', 'Who We Serve')}</h3>
            <p className="text-muted-foreground">
              {L('نخدم المجتمع المصري بأكمله من خلال توفير معلومات طبية موثوقة وشاملة', 'We serve the entire Egyptian community by providing reliable and comprehensive medical information')}
            </p>
          </div>
          
          <div className="bg-card border border-border rounded-2xl p-8 text-center">
            <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <Award className="w-8 h-8 text-primary" />
            </div>
            <h3 className="text-xl font-bold text-foreground mb-3">{L('قيمنا', 'Our Values')}</h3>
            <p className="text-muted-foreground">
              {L('الدقة والموثوقية وسهولة الوصول هي أساس كل ما نقدمه', 'Accuracy, reliability and accessibility are the foundation of everything we offer')}
            </p>
          </div>
        </div>

        {/* Features Summary */}
        <div className="bg-gradient-to-r from-primary/10 to-primary/5 rounded-2xl p-8 text-center">
          <h2 className="text-2xl font-bold text-foreground mb-4">{L('ماذا نقدم؟', 'What We Offer?')}</h2>
          <p className="text-muted-foreground max-w-2xl mx-auto">
            {L(`نسعى لاستكمال قاعدة البيانات لتضم 450 مرضًا جسديًا و200 مرض نفسي و1450 خيار علاج ورعاية، إلى جانب ${firstAidAcademyLessonCount} درسًا وتمرينًا تفاعليًا للإسعافات الأولية وأرقام الطوارئ وحاسبة BMI وخطط النظام الغذائي والبحث عن أقرب المستشفيات والصيدليات.`, `We aim to expand the database to include 450 physical diseases, 200 mental health conditions, and 1,450 treatment and care options, along with ${firstAidAcademyLessonCount} interactive first-aid lessons and scenarios, emergency numbers, a BMI calculator, diet plans, and nearby facility search.`)}
          </p>
        </div>
      </main>

      <Footer />
    </div>
  );
};

export default About;
