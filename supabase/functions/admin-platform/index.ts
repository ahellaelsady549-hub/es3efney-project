import { serve } from 'https://deno.land/std@0.190.0/http/server.ts';
import { createClient, type SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.39.3';

const corsHeaders = {
  'Access-Control-Allow-Origin': 'https://es3efney.vercel.app',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

const jsonResponse = (body: Record<string, unknown>, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders, 'Content-Type': 'application/json' },
  });

const isUuid = (value: unknown): value is string =>
  typeof value === 'string'
  && /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(value);

const requireAdmin = async (request: Request) => {
  const url = Deno.env.get('SUPABASE_URL');
  const anonKey = Deno.env.get('SUPABASE_ANON_KEY');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  const authorization = request.headers.get('Authorization');
  const token = authorization?.match(/^Bearer (.+)$/i)?.[1];
  if (!url || !anonKey || !serviceRoleKey) throw new Error('Supabase server configuration is incomplete');
  if (!token) return { response: jsonResponse({ error: 'Authentication required' }, 401) };

  const authClient = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: authData, error: authError } = await authClient.auth.getUser(token);
  if (authError || !authData.user) return { response: jsonResponse({ error: 'Invalid session' }, 401) };

  const admin = createClient(url, serviceRoleKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const [{ data: role, error: roleError }, { data: suspension, error: suspensionError }] = await Promise.all([
    admin.from('user_roles').select('user_id').eq('user_id', authData.user.id).eq('role', 'admin').maybeSingle(),
    admin.from('account_suspensions').select('id').eq('user_id', authData.user.id).gt('ends_at', new Date().toISOString()).limit(1).maybeSingle(),
  ]);
  if (roleError || suspensionError) throw roleError || suspensionError;
  if (!role) return { response: jsonResponse({ error: 'Administrator access required' }, 403) };
  if (suspension) return { response: jsonResponse({ error: 'Administrator account is restricted' }, 403) };
  return { admin, actorId: authData.user.id };
};

const targetIsAdmin = async (admin: SupabaseClient, userId: string) => {
  const { data, error } = await admin
    .from('user_roles')
    .select('user_id')
    .eq('user_id', userId)
    .eq('role', 'admin')
    .maybeSingle();
  if (error) throw error;
  return Boolean(data);
};

const writeAudit = async (
  admin: SupabaseClient,
  actorId: string,
  action: string,
  targetUserId: string | null,
  resourceId: string | null,
  metadata: Record<string, unknown> = {},
) => {
  const { error } = await admin.from('admin_action_audit').insert({
    actor_user_id: actorId,
    target_user_id: targetUserId,
    action,
    resource_id: resourceId,
    metadata,
  });
  if (error) throw error;
};

const suspendAccount = async (admin: SupabaseClient, actorId: string, input: Record<string, unknown>) => {
  const userId = input.userId;
  const endsAtValue = input.endsAt;
  const reason = typeof input.reason === 'string' ? input.reason.trim() : '';
  if (!isUuid(userId) || userId === actorId) throw new Error('Choose a valid account other than your own');
  if (reason.length < 5 || reason.length > 1000) throw new Error('Restriction reason must be between 5 and 1000 characters');
  const endsAt = typeof endsAtValue === 'string' ? new Date(endsAtValue) : new Date(Number.NaN);
  const durationSeconds = Math.ceil((endsAt.getTime() - Date.now()) / 1000);
  if (!Number.isFinite(durationSeconds) || durationSeconds < 60 || durationSeconds > 365 * 24 * 60 * 60) {
    throw new Error('Restriction must end between one minute and one year from now');
  }
  if (await targetIsAdmin(admin, userId)) throw new Error('Administrator accounts cannot be restricted from this panel');

  const { data: createdRestriction, error: restrictionError } = await admin
    .from('account_suspensions')
    .insert({ user_id: userId, ends_at: endsAt.toISOString(), reason, created_by: actorId })
    .select('id')
    .single();
  if (restrictionError) throw restrictionError;

  try {
    await writeAudit(admin, actorId, 'restrict_account', userId, createdRestriction.id, {
      ends_at: endsAt.toISOString(),
      reason,
    });
  } catch (error) {
    const { error: rollbackError } = await admin.from('account_suspensions').delete().eq('id', createdRestriction.id);
    if (rollbackError) console.error('Could not roll back an unaudited account restriction:', rollbackError);
    throw error;
  }
  return { restrictionId: createdRestriction.id, endsAt: endsAt.toISOString() };
};

const liftRestriction = async (admin: SupabaseClient, actorId: string, input: Record<string, unknown>) => {
  const userId = input.userId;
  if (!isUuid(userId) || userId === actorId) throw new Error('Choose a valid account other than your own');
  const { data: restriction, error: lookupError } = await admin
    .from('account_suspensions')
    .select('id,ends_at')
    .eq('user_id', userId)
    .gt('ends_at', new Date().toISOString())
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();
  if (lookupError) throw lookupError;
  if (!restriction) throw new Error('No active restriction was found for this account');

  const { error: updateError } = await admin
    .from('account_suspensions')
    .update({ ends_at: new Date().toISOString() })
    .eq('id', restriction.id);
  if (updateError) throw updateError;

  try {
    await writeAudit(admin, actorId, 'lift_account_restriction', userId, restriction.id);
  } catch (error) {
    const { error: rollbackError } = await admin
      .from('account_suspensions')
      .update({ ends_at: restriction.ends_at })
      .eq('id', restriction.id);
    if (rollbackError) console.error('Could not restore a restriction after failed audit:', rollbackError);
    throw error;
  }
  return { success: true };
};

const removeStorageFiles = async (admin: SupabaseClient, bucket: string, paths: string[]) => {
  for (let offset = 0; offset < paths.length; offset += 100) {
    const { error } = await admin.storage.from(bucket).remove(paths.slice(offset, offset + 100));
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

const deleteAccount = async (admin: SupabaseClient, actorId: string, input: Record<string, unknown>) => {
  const userId = input.userId;
  if (!isUuid(userId) || userId === actorId) throw new Error('Choose a valid account other than your own');
  if (await targetIsAdmin(admin, userId)) throw new Error('Administrator accounts cannot be deleted from this panel');

  const { data: doctorRows, error: doctorsError } = await admin.from('doctors').select('id,cv_url').eq('user_id', userId);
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

  for (const report of reportRows) {
    const reportId = report.id as string;
    const update = {
      reporter_id: report.reporter_id === userId ? null : report.reporter_id,
      target_user_id: report.target_user_id === userId ? null : report.target_user_id,
      target_doctor_id: doctorIds.includes(report.target_doctor_id as string) ? null : report.target_doctor_id,
      reason: 'Report details were removed after account deletion.',
      admin_notes: null,
      image_path: null,
      anonymized_at: new Date().toISOString(),
    };
    const { error } = await admin.from('user_reports').update(update).eq('id', reportId);
    if (error) throw error;
  }
  await removeStorageFiles(admin, 'user-reports', reportImagePaths);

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
  const chatFilePaths: string[] = [];
  if (conversationIds.length) {
    const { data: messages, error } = await admin
      .from('messages')
      .select('file_url')
      .in('conversation_id', conversationIds);
    if (error) throw error;
    for (const message of messages ?? []) {
      if (typeof message.file_url === 'string' && message.file_url.startsWith('storage:')) {
        chatFilePaths.push(message.file_url.slice('storage:'.length));
      }
    }
  }
  await removeStorageFiles(admin, 'chat-files', chatFilePaths);

  const { data: communityPosts, error: communityPostsError } = await admin
    .from('community_posts')
    .select('id,image_url,video_url,voice_url')
    .eq('user_id', userId);
  if (communityPostsError) throw communityPostsError;
  for (const post of communityPosts ?? []) {
    const { error } = await admin.from('community_posts').update({ parent_id: null }).eq('parent_id', post.id);
    if (error) throw error;
  }
  const communityMediaPaths = (communityPosts ?? [])
    .flatMap((post) => [post.image_url, post.video_url, post.voice_url])
    .filter((path): path is string => typeof path === 'string' && path.length > 0);
  await removeStorageFiles(admin, 'community-media', communityMediaPaths);

  const { error: communityReportsError } = await admin
    .from('community_reports')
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
    'gym_video_analyses',
    'gym_nutrition_goals',
    'user_diseases',
    'user_medications',
    'user_diet_plans',
    'user_personality_results',
    'community_posts',
    'community_likes',
    'ask_me_history',
    'first_aid_learning_stats',
    'first_aid_lesson_completions',
    'first_aid_runner_records',
    'first_aid_simulator_progress',
    'student_learning_items',
    'web_push_subscriptions',
    'user_weight_logs',
    'gym_user_custom_programs',
    'first_aid_daily_mission_claims',
    'first_aid_game_claims',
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

  const buckets = ['identity-documents', 'user-reports', 'doctor-cvs', 'gym-videos'];
  for (const bucket of buckets) {
    const paths = await listUserFiles(admin, bucket, userId);
    await removeStorageFiles(admin, bucket, paths);
  }
  for (const folder of ['images', 'videos', 'voice']) {
    const paths = await listUserFiles(admin, 'community-media', `${folder}/${userId}`);
    await removeStorageFiles(admin, 'community-media', paths);
  }

  const { data: auditEntry, error: auditError } = await admin.from('admin_action_audit').insert({
    actor_user_id: actorId,
    target_user_id: userId,
    action: 'delete_account',
    metadata: {
      status: 'pending',
      records_anonymized: reportIds.length,
      sensitive_report_details_removed: true,
    },
  }).select('id').single();
  if (auditError) throw auditError;

  const { error: deleteError } = await admin.auth.admin.deleteUser(userId);
  if (deleteError) {
    const { error: auditUpdateError } = await admin.from('admin_action_audit')
      .update({ action: 'delete_account_failed', metadata: { status: 'failed' } })
      .eq('id', auditEntry.id);
    if (auditUpdateError) console.error('Could not record account deletion failure:', auditUpdateError);
    throw deleteError;
  }
  const { error: auditUpdateError } = await admin.from('admin_action_audit')
    .update({
      target_user_id: null,
      metadata: {
        status: 'completed',
        records_anonymized: reportIds.length,
        sensitive_report_details_removed: true,
      },
    })
    .eq('id', auditEntry.id);
  if (auditUpdateError) throw new Error(`Account was deleted, but the audit record could not be finalized: ${auditUpdateError.message}`);
  return { success: true };
};

const listMedicalConversations = async (
  admin: SupabaseClient,
  actorId: string,
  input: Record<string, unknown>,
) => {
  const page = Number.isInteger(input.page) ? Number(input.page) : 0;
  if (page < 0 || page > 10000) throw new Error('Invalid conversation page');
  const from = page * 50;
  const { data: conversations, error } = await admin
    .from('conversations')
    .select('id,user_id,doctor_id,created_at,updated_at')
    .order('updated_at', { ascending: false })
    .range(from, from + 49);
  if (error) throw error;

  const rows = conversations ?? [];
  await writeAudit(admin, actorId, 'list_medical_conversations', null, null, {
    page,
    returned_conversations: rows.length,
  });
  const userIds = [...new Set(rows.map((conversation) => conversation.user_id))];
  const doctorIds = [...new Set(rows.map((conversation) => conversation.doctor_id))];
  const [{ data: profiles, error: profilesError }, { data: doctors, error: doctorsError }] = await Promise.all([
    userIds.length
      ? admin.from('profiles').select('user_id,full_name,email').in('user_id', userIds)
      : Promise.resolve({ data: [], error: null }),
    doctorIds.length
      ? admin.from('doctors').select('id,user_id,specialty,workplace_name').in('id', doctorIds)
      : Promise.resolve({ data: [], error: null }),
  ]);
  if (profilesError || doctorsError) throw profilesError || doctorsError;

  const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
  const doctorById = new Map((doctors ?? []).map((doctor) => [doctor.id, doctor]));

  return rows.map((conversation) => {
    const doctor = doctorById.get(conversation.doctor_id);
    return {
      ...conversation,
      user: profileById.get(conversation.user_id) ?? null,
      doctor: doctor ? { ...doctor, profile: profileById.get(doctor.user_id) ?? null } : null,
    };
  });
};

const readMedicalConversation = async (
  admin: SupabaseClient,
  actorId: string,
  input: Record<string, unknown>,
) => {
  const conversationId = input.conversationId;
  const bookingId = input.bookingId;
  const messagePage = Number.isInteger(input.messagePage) ? Number(input.messagePage) : 0;
  if (!isUuid(conversationId)) throw new Error('Invalid conversation id');
  if (messagePage < 0 || messagePage > 10000) throw new Error('Invalid message page');
  const { data: conversation, error: conversationError } = await admin
    .from('conversations')
    .select('id,user_id,doctor_id,created_at,updated_at')
    .eq('id', conversationId)
    .maybeSingle();
  if (conversationError) throw conversationError;
  if (!conversation) throw new Error('Conversation not found');

  let booking: Record<string, unknown> | null = null;
  if (bookingId !== undefined) {
    if (!isUuid(bookingId)) throw new Error('Invalid appointment id');
    const { data, error } = await admin
      .from('doctor_bookings')
      .select('id,user_id,doctor_id,starts_at,ends_at,status,created_at')
      .eq('id', bookingId)
      .eq('user_id', conversation.user_id)
      .eq('doctor_id', conversation.doctor_id)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('Appointment not found for this conversation');
    booking = data;
  }

  await writeAudit(admin, actorId, 'read_medical_conversation', conversation.user_id, conversation.id, {
    mode: 'read_only',
    booking_id: booking?.id ?? null,
    message_page: messagePage,
  });

  const messageFrom = messagePage * 500;
  const [{ data: messages, error: messagesError }, { data: userProfile, error: userProfileError }, { data: doctor, error: doctorError }, { data: bookings, error: bookingsError }] = await Promise.all([
    admin.from('messages')
      .select('id,conversation_id,sender_id,content,file_url,file_type,created_at,edited_at,deleted_at')
      .eq('conversation_id', conversation.id)
      .order('created_at', { ascending: false })
      .range(messageFrom, messageFrom + 500),
    admin.from('profiles').select('user_id,full_name,email').eq('user_id', conversation.user_id).maybeSingle(),
    admin.from('doctors').select('id,user_id,specialty,workplace_name').eq('id', conversation.doctor_id).maybeSingle(),
    admin.from('doctor_bookings')
      .select('id,starts_at,ends_at,status')
      .eq('user_id', conversation.user_id)
      .eq('doctor_id', conversation.doctor_id)
      .order('starts_at', { ascending: false })
      .limit(50),
  ]);
  if (messagesError || userProfileError || doctorError || bookingsError) {
    throw messagesError || userProfileError || doctorError || bookingsError;
  }

  const doctorProfile = doctor
    ? await admin.from('profiles').select('user_id,full_name,email').eq('user_id', doctor.user_id).maybeSingle()
    : { data: null, error: null };
  if (doctorProfile.error) throw doctorProfile.error;

  const messageRows = messages ?? [];
  const messagesWithSignedFiles = await Promise.all(messageRows.slice(0, 500).map(async (message) => {
    if (!message.file_url?.startsWith('storage:')) return message;
    const path = message.file_url.slice('storage:'.length);
    const { data, error } = await admin.storage.from('chat-files').createSignedUrl(path, 300);
    if (error) {
      console.error('Could not sign an administrator chat attachment:', error);
      return { ...message, file_url: null };
    }
    return { ...message, file_url: data.signedUrl };
  }));

  return {
    conversation,
    user: userProfile,
    doctor: doctor ? { ...doctor, profile: doctorProfile.data } : null,
    booking,
    bookings: bookings ?? [],
    messages: messagesWithSignedFiles.reverse(),
    messagePage,
    messagesHasMore: messageRows.length > 500,
    readOnly: true,
  };
};

const listAppointments = async (
  admin: SupabaseClient,
  actorId: string,
  input: Record<string, unknown>,
) => {
  const now = new Date();
  const page = Number.isInteger(input.page) ? Number(input.page) : 0;
  if (page < 0 || page > 10000) throw new Error('Invalid appointment page');
  const from = page * 500;
  const { data: appointments, error } = await admin
    .from('doctor_bookings')
    .select('id,user_id,doctor_id,starts_at,ends_at,status')
    .in('status', ['pending', 'confirmed'])
    .order('starts_at', { ascending: true })
    .range(from, from + 500);
  if (error) throw error;

  const appointmentRows = appointments ?? [];
  const active = appointmentRows.slice(0, 500);
  const userIds = [...new Set(active.map((booking) => booking.user_id))];
  const doctorIds = [...new Set(active.map((booking) => booking.doctor_id))];
  const [{ data: profiles, error: profilesError }, { data: doctors, error: doctorsError }, { data: admins, error: adminsError }] = await Promise.all([
    userIds.length
      ? admin.from('profiles').select('user_id,full_name,email').in('user_id', userIds)
      : Promise.resolve({ data: [], error: null }),
    doctorIds.length
      ? admin.from('doctors').select('id,user_id,specialty,workplace_name').in('id', doctorIds)
      : Promise.resolve({ data: [], error: null }),
    admin.from('user_roles').select('user_id').eq('role', 'admin'),
  ]);
  if (profilesError || doctorsError || adminsError) throw profilesError || doctorsError || adminsError;

  const profileById = new Map((profiles ?? []).map((profile) => [profile.user_id, profile]));
  const doctorById = new Map((doctors ?? []).map((doctor) => [doctor.id, doctor]));
  const { data: conversations, error: conversationError } = await admin
    .from('conversations')
    .select('id,user_id,doctor_id')
    .in('user_id', userIds.length ? userIds : ['00000000-0000-0000-0000-000000000000'])
    .in('doctor_id', doctorIds.length ? doctorIds : ['00000000-0000-0000-0000-000000000000']);
  if (conversationError) throw conversationError;
  const conversationByPair = new Map((conversations ?? []).map((conversation) => [
    `${conversation.user_id}:${conversation.doctor_id}`,
    conversation.id,
  ]));

  const started = active.filter((booking) =>
    booking.status === 'confirmed'
    && new Date(booking.starts_at).getTime() <= now.getTime()
    && new Date(booking.ends_at).getTime() > now.getTime(),
  );

  if (started.length && admins?.length) {
    const notifications = started.flatMap((booking) => admins.map((recipient) => {
      const conversationId = conversationByPair.get(`${booking.user_id}:${booking.doctor_id}`);
      return {
        recipient_user_id: recipient.user_id,
        booking_id: booking.id,
        conversation_id: conversationId ?? null,
        event_type: 'session_started',
        title_ar: 'بدأ موعد جلسة طبية',
        title_en: 'Medical session started',
        body_ar: 'بدأت جلسة طبية. اضغط للاطلاع عليها بوضع القراءة فقط.',
        body_en: 'A medical session has started. Open it in read-only mode.',
        href: `/admin?tab=sessions&booking=${booking.id}`,
      };
    }));
    const validNotifications = notifications.filter((notification) => notification.conversation_id);
    for (let offset = 0; offset < validNotifications.length; offset += 100) {
      const { error: notificationError } = await admin
        .from('admin_session_notifications')
        .upsert(validNotifications.slice(offset, offset + 100), { onConflict: 'booking_id,recipient_user_id,event_type', ignoreDuplicates: true });
      if (notificationError) throw notificationError;
    }
  }

  const result = active.map((booking) => {
    const doctor = doctorById.get(booking.doctor_id);
    return {
      ...booking,
      user: profileById.get(booking.user_id) ?? null,
      doctor: doctor ? { ...doctor, profile: profileById.get(doctor.user_id) ?? null } : null,
      conversation_id: conversationByPair.get(`${booking.user_id}:${booking.doctor_id}`) ?? null,
    };
  });
  await writeAudit(admin, actorId, 'list_medical_appointments', null, null, {
    returned_appointments: result.length,
  });
  return { appointments: result, hasMore: appointmentRows.length > 500 };
};

serve(async (request) => {
  if (request.method === 'OPTIONS') return new Response(null, { headers: corsHeaders });
  if (request.method !== 'POST') return jsonResponse({ error: 'Method not allowed' }, 405);

  try {
    const authorization = await requireAdmin(request);
    if (authorization.response) return authorization.response;
    if (!authorization.admin || !authorization.actorId) throw new Error('Administrator session could not be verified');

    const input = await request.json() as Record<string, unknown>;
    const action = input.action;
    if (action === 'restrict_account') {
      return jsonResponse(await suspendAccount(authorization.admin, authorization.actorId, input));
    }
    if (action === 'lift_account_restriction') {
      return jsonResponse(await liftRestriction(authorization.admin, authorization.actorId, input));
    }
    if (action === 'delete_account') {
      return jsonResponse(await deleteAccount(authorization.admin, authorization.actorId, input));
    }
    if (action === 'read_account_details') {
      if (!isUuid(input.userId)) throw new Error('Invalid account id');
      await writeAudit(
        authorization.admin,
        authorization.actorId,
        'read_account_details',
        input.userId,
        null,
        { includes_identity_and_professional_application_data: true },
      );
      return jsonResponse({ success: true });
    }
    if (action === 'list_medical_conversations') {
      return jsonResponse({ conversations: await listMedicalConversations(authorization.admin, authorization.actorId, input) });
    }
    if (action === 'read_medical_conversation') {
      return jsonResponse(await readMedicalConversation(authorization.admin, authorization.actorId, input));
    }
    if (action === 'list_appointments') {
      return jsonResponse(await listAppointments(authorization.admin, authorization.actorId, input));
    }
    return jsonResponse({ error: 'Unsupported administrator action' }, 400);
  } catch (error) {
    console.error('Admin platform action failed:', error);
    const rawMessage = error instanceof Error ? error.message : '';
    const safeMessage = /choose a valid|invalid |must be between|must end|not found|unsupported|reason must/i.test(rawMessage)
      ? rawMessage
      : 'Unexpected administrator action failure';
    const status = safeMessage === rawMessage
      ? 400
      : 500;
    return jsonResponse({ error: safeMessage }, status);
  }
});
