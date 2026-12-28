import { createClient } from '@supabase/supabase-js';
import { createAccount, deleteAccount, setSuspended, updateAccount } from './accounts.ts';
import { closeOwnAccount } from './closeAccount.ts';
import { corsHeaders, text } from './http.ts';
import { accountHistory, listAccounts } from './listAccounts.ts';
import { logLogin, logLoginFailure } from './logins.ts';
import { requireSuperAdmin } from './session.ts';

/** Atiende una petición. Cada acción lleva `await` para que sus errores lleguen al `catch` de aquí. */
export async function handleRequest(request: Request): Promise<Response> {
  if (request.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });

  try {
    const url = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const adminClient = createClient(url, serviceKey);
    const body = (await request.json()) as Record<string, unknown>;
    const action = body.action;

    // Sin sesión.
    if (action === 'log-login-failure') return await logLoginFailure(adminClient, request, body);

    const authorization = request.headers.get('Authorization');
    if (!authorization) throw new Error('No autorizado');

    const callerClient = createClient(url, anonKey, {
      global: { headers: { Authorization: authorization } },
    });
    const {
      data: { user: caller },
      error: callerError,
    } = await callerClient.auth.getUser();
    if (callerError || !caller) throw new Error('No autorizado');

    // Cualquier cuenta con sesión, solo sobre sí misma.
    if (action === 'log-login') return await logLogin(adminClient, request, caller.id);
    if (action === 'delete-self') return await closeOwnAccount(adminClient, caller.id, body);

    // Desde aquí, solo superadministradores.
    const session = await requireSuperAdmin(adminClient, caller.id);
    const id = text(body.id);
    if (action === 'list') return await listAccounts(adminClient);
    if (action === 'history') return await accountHistory(adminClient, id);
    if (action === 'create') return await createAccount(session, body);
    if (action === 'update') return await updateAccount(session, id, body);
    if (action === 'suspend' || action === 'unsuspend')
      return await setSuspended(session, id, action === 'suspend', body);
    if (action === 'delete') return await deleteAccount(session, id);

    throw new Error('Acción no válida');
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : 'Error inesperado' },
      { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } },
    );
  }
}
