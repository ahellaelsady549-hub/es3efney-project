import { CREATOR_SOCIAL_LINKS } from '@/lib/socialLinks';

const arabicCreatorQuestionPattern =
  /(?:(?:مين|من)\s+(?:(?:هو|اللي|الذى|الذي)\s+)?(?:عمل|عامل|أنشأ|انشأ|أسس|اسس|صمم|طور|بنى|بني|نفذ|نفّذ)\s+(?:موقع|الموقع|المنصة|إسعفني|اسعفني)|(?:مين|من)\s+(?:(?:هو|اللي)\s+)?(?:مطور|المطور|مبرمج|المبرمج|مصمم|المصمم|مؤسس|المؤسس|منشئ|المنشئ|مالك|المالك|منفذ|المنفذ)\s+(?:الموقع|المنصة|إسعفني|اسعفني)|(?:مين|من)\s+(?:(?:هو|اللي)\s+)?صاحب\s+(?:(?:الفكر(?:ة|ه)|فكر(?:ة|ه)|فكرت(?:ه|ها))\s+(?:الموقع|المنصة|إسعفني|اسعفني)|(?:الموقع|المنصة|إسعفني|اسعفني))|(?:لمن|لمين|مين)\s+(?:تعود\s+)?ملكي(?:ة|ته|تها)(?:\s+(?:الموقع|المنصة|إسعفني|اسعفني))?|(?:ال)?ملكي(?:ة|ته|تها)\s+(?:(?:الموقع|المنصة|إسعفني|اسعفني)\s+)?(?:لمن|لمين|مين)|(?:مين|من)\s+(?:يملك|يمتلك)\s+(?:الموقع|المنصة|إسعفني|اسعفني))/i;

const genericArabicCreatorQuestionPattern =
  /^(?:(?:مين|من)\s+(?:(?:هو|اللي)\s+)?(?:المطور|مطور|المبرمج|مبرمج|المؤسس|مؤسس|المالك|مالك|المنفذ|منفذ|صاحب\s+(?:الفكر(?:ة|ه)|فكر(?:ة|ه)|فكرت(?:ه|ها)|الموقع)|صاحب\s+الموقع)|(?:لمن|لمين|مين)\s+(?:تعود\s+)?ملكي(?:ة|ته|تها)|(?:ال)?ملكي(?:ة|ته|تها)\s+(?:لمن|لمين|مين))$/i;

const englishCreatorQuestionPattern =
  /(?:\bwho\s+(?:(?:is\s+(?:the\s+)?(?:developer|programmer|creator|founder|owner|designer|implementer|executor)\s+of\s+(?:the\s+)?(?:website|site|platform|app|es3efny)|(?:website|site|platform|app)\s+(?:owner|developer|creator|founder|implementer|executor))|(?:made|created|founded|built|developed|designed|implemented|executed)\s+(?:(?:the|this|that)\s+)?(?:website|site|platform|app|es3efny)|owns\s+(?:(?:the\s+)?(?:website|site|platform|app|es3efny)|(?:this|that)\s+(?:website|site|platform|app)|it)|does\s+(?:the\s+)?(?:website|site|platform|app|it)\s+belong\s+to|is\s+behind\s+(?:the\s+)?(?:website|site|platform|es3efny))|(?:owner|ownership)\s+of\s+(?:the\s+)?(?:website|site|platform|app|es3efny))/i;

const genericEnglishCreatorQuestionPattern =
  /^(?:who\s+is\s+(?:the\s+)?(?:developer|programmer|creator|founder|owner|designer|implementer|executor)|who\s+(?:made|created|founded|built|developed|designed|implemented|executed)\s+it|who\s+owns\s+it|who\s+does\s+it\s+belong\s+to|who\s+is\s+behind\s+it)$/i;

export function getSiteCreatorReply(question: string): string | null {
  const normalizedQuestion = question
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[؟?!.,،]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!(
    arabicCreatorQuestionPattern.test(normalizedQuestion)
    || genericArabicCreatorQuestionPattern.test(normalizedQuestion)
    || englishCreatorQuestionPattern.test(normalizedQuestion)
    || genericEnglishCreatorQuestionPattern.test(normalizedQuestion)
  )) return null;

  if (/[A-Za-z]/.test(normalizedQuestion) && !/[\u0600-\u06FF]/.test(normalizedQuestion)) {
    return `Mohamed Abdelaziz Mahmoud is the developer, creator, and owner of the Es3efny website.\n\nHis accounts:\n- [Instagram account](${CREATOR_SOCIAL_LINKS.instagram})\n- [Facebook account](${CREATOR_SOCIAL_LINKS.facebook})\n- [TikTok account](${CREATOR_SOCIAL_LINKS.tiktok})`;
  }

  return `محمد عبد العزيز محمود هو مطوّر موقع إسعفني وصاحب فكرته وملكيته.\n\nحساباته:\n- [حساب الإنستا](${CREATOR_SOCIAL_LINKS.instagram})\n- [حساب الفيس](${CREATOR_SOCIAL_LINKS.facebook})\n- [حساب التيك توك](${CREATOR_SOCIAL_LINKS.tiktok})`;
}
