import { serve } from 'https://deno.land/std@0.168.0/http/server.ts';
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const removeStorageFiles = async (admin: SupabaseClient, bucket: string, paths: string[]) => {
  const uniquePaths = [...new Set(paths)];
  for (let offset = 0; offset < uniquePaths.length; offset += 100) {
    const { error } = await admin.storage.from(bucket).remove(uniquePaths.slice(offset, offset + 100));
    if (error) throw new Error(`Could not remove ${bucket} files: ${error.message}`);
  }
};

const listUserFiles = async (admin: SupabaseClient, bucket: string, prefix: string): Promise<string[]> => {
  const files: string[] = [];
  const walk = async (folder: string): Promise<void> => {
    const { data, error } = await admin.storage.from(bucket).list(folder, { limit: 1000 });
    if (error) {
      if (/bucket not found|not found/i.test(error.message)) return;
      throw new Error(`Could not inspect ${bucket} files: ${error.message}`);
    }
    for (const entry of data ?? []) {
      const path = `${folder}/${entry.name}`;
      if (entry.id === null) await walk(path);
      else files.push(path);
    }
  };
  await walk(prefix);
  return files;
};

const deleteAccountData = async (admin: SupabaseClient, userId: string) => {
  const { data: doctorRows, error: doctorsError } = await admin
    .from('doctors')
    .select('id')
    .eq('user_id', userId);
  if (doctorsError) throw doctorsError;
  const doctorIds = (doctorRows ?? []).map((doctor) => doctor.id as string);

  const [{ data: reportedByUser, error: reporterError }, { data: targetedUser, error: targetError }] = await Promise.all([
    admin.from('user_reports').select('id,reporter_id,target_user_id,target_doctor_id,image_path').eq('reporter_id', userId),
    admin.from('user_reports').select('id,reporter_id,target_user_id,target_doctor_id,image_path').eq('target_user_id', userId),
  ]);
  if (reporterError || targetError) throw reporterError || targetError;

  let targetedDoctors: Array<Record<string, unknown>> = [];
  if (doctorIds.length) {
    const { data, error } = await admin
      .from('user_reports')
      .select('id,reporter_id,target_user_id,target_doctor_id,image_path')
      .in('target_doctor_id', doctorIds);
    if (error) throw error;
    targetedDoctors = data ?? [];
  }

  const reports = new Map<string, Record<string, unknown>>();
  for (const report of [...(reportedByUser ?? []), ...(targetedUser ?? []), ...targetedDoctors]) {
    reports.set(report.id as string, report);
  }
  const reportRows = [...reports.values()];
  const reportImagePaths = reportRows.flatMap((report) =>
    typeof report.image_path === 'string' ? [report.image_path] : [],
  );
  const reportIds = reportRows.map((report) => report.id as string);

  const [{ data: patientConversations, error: patientConversationsError }, { data: doctorConversations, error: doctorConversationsError }] = await Promise.all([
    admin.from('conversations').select('id').eq('user_id', userId),
    doctorIds.length
      ? admin.from('conversations').select('id').in('doctor_id', doctorIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (patientConversationsError || doctorConversationsError) {
    throw patientConversationsError || doctorConversationsError;
  }
  const conversationIds = [...new Set([
    ...(patientConversations ?? []).map((conversation) => conversation.id as string),
    ...(doctorConversations ?? []).map((conversation) => conversation.id as string),
  ])];

  const [{ data: messages, error: messagesError }, { data: communityPosts, error: communityPostsError }] = await Promise.all([
    conversationIds.length
      ? admin.from('messages').select('file_url').in('conversation_id', conversationIds)
      : Promise.resolve({ data: [], error: null }),
    admin.from('community_posts').select('id,image_url,video_url,voice_url').eq('user_id', userId),
  ]);
  if (messagesError || communityPostsError) throw messagesError || communityPostsError;
  const chatFilePaths = (messages ?? []).flatMap((message) =>
    typeof message.file_url === 'string' && message.file_url.startsWith('storage:')
      ? [message.file_url.slice('storage:'.length)]
      : [],
  );
  const communityMediaPaths = (communityPosts ?? [])
    .flatMap((post) => [post.image_url, post.video_url, post.voice_url])
    .filter((path): path is string => typeof path === 'string' && path.length > 0);
  for (const post of communityPosts ?? []) {
    const { error } = await admin.from('community_posts').update({ parent_id: null }).eq('parent_id', post.id);
    if (error) throw error;
  }

  const personalStoragePaths = await Promise.all(
    ['identity-documents', 'user-reports', 'doctor-cvs', 'gym-videos'].map((bucket) =>
      listUserFiles(admin, bucket, userId),
    ),
  );
  const communityStoragePaths = await Promise.all(
    ['images', 'videos', 'voice'].map((folder) =>
      listUserFiles(admin, 'community-media', `${folder}/${userId}`),
    ),
  );
  const buckets = ['identity-documents', 'user-reports', 'doctor-cvs', 'gym-videos'];
  await Promise.all([
    removeStorageFiles(admin, 'user-reports', [...reportImagePaths, ...(personalStoragePaths[1] ?? [])]),
    removeStorageFiles(admin, 'chat-files', chatFilePaths),
    removeStorageFiles(admin, 'community-media', [...communityMediaPaths, ...communityStoragePaths.flat()]),
    ...personalStoragePaths.flatMap((paths, index) => index === 1
      ? []
      : [
          removeStorageFiles(admin, buckets[index], paths),
        ],
    ),
  ]);

  for (const report of reportRows) {
    const reportId = report.id as string;
    const { error } = await admin.from('user_reports').update({
      reporter_id: report.reporter_id === userId ? null : report.reporter_id,
      target_user_id: report.target_user_id === userId ? null : report.target_user_id,
      target_doctor_id: doctorIds.includes(report.target_doctor_id as string) ? null : report.target_doctor_id,
      reason: 'Report details were removed after account deletion.',
      admin_notes: null,
      image_path: null,
      anonymized_at: new Date().toISOString(),
    }).eq('id', reportId);
    if (error) throw error;
  }
  const { error: communityReportsError } = await admin.from('community_reports')
    .update({
      reporter_id: null,
      reason: 'Report details were removed after account deletion.',
      anonymized_at: new Date().toISOString(),
    })
    .eq('reporter_id', userId);
  if (communityReportsError) throw communityReportsError;

  const userOwnedTables = [
    'gym_food_logs',
    'gym_workout_logs',
    'gym_user_program',
    'gym_user_custom_programs',
    'gym_video_analyses',
    'gym_nutrition_goals',
    'user_diseases',
    'user_medications',
    'user_diet_plans',
    'user_personality_results',
    'user_weight_logs',
    'community_posts',
    'community_likes',
    'ask_me_history',
    'first_aid_learning_stats',
    'first_aid_lesson_completions',
    'first_aid_daily_mission_claims',
    'first_aid_game_claims',
    'first_aid_runner_records',
    'first_aid_simulator_progress',
    'student_learning_items',
    'web_push_subscriptions',
    'doctor_ratings',
  ];
  for (const table of userOwnedTables) {
    const { error } = await admin.from(table).delete().eq('user_id', userId);
    if (error) throw new Error(`Could not remove account data from ${table}: ${error.message}`);
  }

  if (conversationIds.length) {
    const { error } = await admin.from('conversations').delete().in('id', conversationIds);
    if (error) throw error;
  }
  const { error: bansError } = await admin.from('community_bans').delete().eq('user_id', userId);
  if (bansError) throw bansError;
  const { error: doctorDeleteError } = await admin.from('doctors').delete().eq('user_id', userId);
  if (doctorDeleteError) throw doctorDeleteError;
  const { error: auditAnonymizeError } = await admin.from('admin_action_audit')
    .update({ target_user_id: null })
    .eq('target_user_id', userId);
  if (auditAnonymizeError) throw auditAnonymizeError;

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) throw deleteError;
  return { success: true, reports_anonymized: reportIds.length };
};

serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (req.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const authorization = req.headers.get('Authorization');
    const token = authorization?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) return jsonResponse({ error: 'Authentication required' }, 401);

    const url = Deno.env.get('SUPABASE_URL');
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !anonKey || !serviceRoleKey) throw new Error('Supabase server configuration is incomplete');

    const anon = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: userData, error: userError } = await anon.auth.getUser(token);
    if (userError || !userData.user) return jsonResponse({ error: 'Invalid session' }, 401);

    const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
    return jsonResponse(await deleteAccountData(admin, userData.user.id));
  } catch (error) {
    console.error('Account deletion failed:', error);
    const message = error instanceof Error ? error.message : 'Unexpected account deletion failure';
    return jsonResponse({ error: message }, 500);
  }
});
