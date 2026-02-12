
const SUPABASE_URL = 'https://qyyaenllgslfcoreehpp.supabase.co';
const SUPABASE_KEY = 'sb_publishable_JBFez_GpflQwXEXNpsVlPA_pAj2r1yi';

// The CDN script creates a global 'supabase' object containing the library methods.
// We need to capture the createClient function from it.
const { createClient } = window.supabase;

// Now we initialize the client.
// We overwrite the global 'supabase' variable so that store.js and app.js can use it directly as the client.
// We use simple assignment to window.supabase to avoid 'const' redeclaration errors.
window.supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

console.log('Supabase Client Initialized and Global Overwritten');
