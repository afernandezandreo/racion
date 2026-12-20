import { createServerFn } from '@tanstack/react-start';

export const firmarFoto = createServerFn({ method: 'POST' })
  .inputValidator((data: { path: string }) => {
    if (!/^(registros|referencias|mediciones|evento)\/[a-f0-9-]+\.jpg$/.test(data.path)) throw new Error('Foto no válida');
    return data;
  })
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // Public demo: only sign photos already attached to a displayed record, never arbitrary storage paths.
    const references = await Promise.all((['registros','menus','mediciones','bandejas_evento'] as const).map(async (table) => {
      const r = await supabaseAdmin.from(table).select('id').eq('foto_url', data.path).limit(1);
      return !!r.data?.length;
    }));
    if (!references.some(Boolean)) return null;
    const { data: signed, error } = await supabaseAdmin.storage.from('fotos').createSignedUrl(data.path, 300);
    if (error || !signed) return null;
    // Browser-facing origin must remain the configured public storage URL.
    const publicOrigin = import.meta.env['VITE_SUPABASE_URL'];
    const url = new URL(signed.signedUrl);
    return publicOrigin ? `${publicOrigin}${url.pathname}${url.search}` : signed.signedUrl;
  });