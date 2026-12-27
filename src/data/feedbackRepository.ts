import { loadSupabase } from '@/lib/supabase/client';

export const FEEDBACK_KINDS = ['idea', 'problem', 'question'] as const;
export type FeedbackKind = (typeof FEEDBACK_KINDS)[number];

export type Feedback = {
  id: number;
  kind: FeedbackKind;
  message: string;
  /** Lo escribe quien no tiene cuenta. */
  name?: string;
  email?: string;
  profileId?: string;
  createdAt: string;
  resolved: boolean;
};

async function client() {
  const db = await loadSupabase();
  if (!db) throw new Error('Supabase no está configurado.');
  return db;
}

/** Con sesión, el nombre y el correo sobran. Falla en modo demo y sin la migración 20270113120000. */
export async function sendFeedback(
  kind: FeedbackKind,
  message: string,
  name: string,
  email: string,
) {
  const { error } = await (
    await client()
  ).rpc('send_feedback', {
    p_kind: kind,
    p_message: message.trim(),
    p_name: name.trim(),
    p_email: email.trim(),
  });
  if (error) throw error;
}

export async function setFeedbackResolved(id: number, resolved: boolean) {
  const { error } = await (
    await client()
  )
    .from('feedback')
    .update({ resolved_at: resolved ? new Date().toISOString() : null })
    .eq('id', id)
    .select('id')
    .single();
  if (error) throw error;
}

export async function deleteFeedback(id: number) {
  const { error } = await (
    await client()
  )
    .from('feedback')
    .delete()
    .eq('id', id)
    .select('id')
    .single();
  if (error) throw error;
}
