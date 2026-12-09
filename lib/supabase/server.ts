import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";

// Клиент от имени вошедшего человека: все запросы проходят через RLS.
export async function supabaseServer() {
  const cookieStore = await cookies();
  return createServerClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (toSet) => {
        try {
          toSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // В серверных компонентах куки менять нельзя, их обновляет proxy.ts.
        }
      },
    },
  });
}
