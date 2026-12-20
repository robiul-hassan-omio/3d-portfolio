import { createClient } from "@supabase/supabase-js";
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  url = process.env.NEXT_PUBLIC_SUPABASE_URL;
export const client =
  url && key
    ? createClient(url, key, {
        auth: { flowType: "pkce", detectSessionInUrl: true },
      })
    : null;
export async function api<T>(
  action: object | File,
  path = "/api/admin",
): Promise<T> {
  const session = (await client?.auth.getSession())?.data.session;
  if (!session) throw Error("Sign in first");
  const upload = action instanceof File;
  const res = await fetch(upload ? "/api/upload" : path, {
    method: "POST",
    headers: {
      Authorization: "Bearer " + session.access_token,
      "Content-Type": upload
        ? action.name.toLowerCase().endsWith(".glb")
          ? "model/gltf-binary"
          : action.type
        : "application/json",
    },
    body: upload ? action : JSON.stringify(action),
  });
  const data = await res.json();
  if (!res.ok) throw Error(data.error);
  return data;
}
