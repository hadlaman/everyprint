// Public settings for the browser (safe to share: these are not secrets).
export default async () =>
  new Response(
    JSON.stringify({
      supabaseUrl: process.env.SUPABASE_URL || '',
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY || '',
      paypalClientId: process.env.PAYPAL_CLIENT_ID || '',
    }),
    { headers: { 'content-type': 'application/json', 'cache-control': 'public, max-age=300' } }
  );
