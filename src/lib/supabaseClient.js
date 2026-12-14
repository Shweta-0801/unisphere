// Stateless configuration ONLY for invoking the Supabase assignment email Edge Function.
// No Supabase database queries, storage buckets, or Supabase Auth clients are created here.

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL || "").trim().replace(/\/$/, "");
const supabaseFunctionKey = (
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
  import.meta.env.VITE_SUPABASE_KEY ||
  ""
).trim();

export const isEmailFunctionConfigured = Boolean(supabaseUrl && supabaseFunctionKey);

export const emailFunctionEndpoint = isEmailFunctionConfigured
  ? `${supabaseUrl}/functions/v1/send-assignment-notifications`
  : null;

export const emailFunctionHost = (() => {
  if (!supabaseUrl) return null;
  try {
    return new URL(supabaseUrl).hostname;
  } catch {
    return supabaseUrl;
  }
})();

export const emailFunctionConfigMessage = isEmailFunctionConfigured
  ? null
  : "Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY) in .env.local to invoke the assignment email Edge Function.";

export async function invokeAssignmentEmailEdgeFunction(payload) {
  if (!isEmailFunctionConfigured || !emailFunctionEndpoint) {
    throw new Error(emailFunctionConfigMessage);
  }

  const response = await fetch(emailFunctionEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: supabaseFunctionKey,
      Authorization: `Bearer ${supabaseFunctionKey}`
    },
    body: JSON.stringify(payload)
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(
      data?.error || data?.message || `Email Edge Function returned HTTP ${response.status}.`
    );
  }

  return data;
}
