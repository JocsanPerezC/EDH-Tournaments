export const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};

export const text = (value: unknown) => (typeof value === 'string' ? value.trim() : '');

export const json = (payload: unknown) =>
  Response.json(payload, { headers: { ...corsHeaders, 'Content-Type': 'application/json' } });
