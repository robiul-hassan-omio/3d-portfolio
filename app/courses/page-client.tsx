"use client";
import { useState, useEffect } from "react";
import { client, api } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import type { Item } from "@/lib/defaults";
import "../admin/panel.css";
export function MemberAccess({ login = false }: { login?: boolean }) {
  const [join, joining] = useState(false),
    [link, viaLink] = useState(false),
    [providers, available] = useState<Record<string, boolean>>({}),
    [items, load] = useState<Item[] | null>(null),
    [status, msg] = useState(""),
    [busy, wait] = useState(false);
  useEffect(() => {
    if (!client) return;
    fetch(process.env.NEXT_PUBLIC_SUPABASE_URL + "/auth/v1/settings", {
      headers: { apikey: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY! },
    })
      .then((r) => (r.ok ? r.json() : null))
      .then((settings) => available(settings?.external || {}))
      .catch(() => {});
    const { data } = client.auth.onAuthStateChange((_event, session) => {
      if (!session) {
        load(null);
        return;
      }
      setTimeout(
        () =>
          api<{ items: Item[] }>({}, "/api/courses")
            .then((data) => {
              load(data.items);
              msg("");
            })
            .catch(() => msg("Confirm your email to continue.")),
        0,
      );
    });
    return () => data.subscription.unsubscribe();
  }, []);
  async function sign(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!client) return;
    wait(true);
    msg("");
    const form = new FormData(e.currentTarget),
      email = String(form.get("email")),
      password = String(form.get("password"));
    try {
      if (link) {
        const r = await client.auth.signInWithOtp({
          email,
          options: {
            shouldCreateUser: false,
            emailRedirectTo: location.origin + "/courses",
          },
        });
        if (r.error) throw r.error;
        msg("Check your inbox. Open the sign-in link in this browser.");
      } else if (join) {
        const r = await client.auth.signUp({
          email,
          password,
          options: { emailRedirectTo: location.origin + "/courses" },
        });
        if (r.error) throw r.error;
        msg("Check your email for a confirmation link.");
      } else {
        const r = await client.auth.signInWithPassword({ email, password });
        if (r.error) throw r.error;
      }
    } catch (e) {
      msg((e as Error).message);
    } finally {
      wait(false);
    }
  }
  return (
    <main className="panel login">
      <form
        onSubmit={sign}
        style={{ width: "min(92vw,420px)", animation: "settle .55s both" }}
      >
        <a href="/">↖ OMIO / Showroom</a>
        <h1>
          {items
            ? "Courses"
            : login
              ? join
                ? "Create account"
                : "Sign in"
              : "Courses"}
        </h1>
        {items ? (
          <>
            <p>Signed in · Member access</p>
            {items.length ? (
              items.map((x) => (
                <article className="revision" key={x.id}>
                  <h3>{x.title}</h3>
                  <p>{x.description}</p>
                  {x.link && (
                    <a href={x.link} rel="noreferrer" target="_blank">
                      Open lesson ↗
                    </a>
                  )}
                </article>
              ))
            ) : (
              <p>There are no published lessons yet.</p>
            )}
            <Button type="button" onClick={() => client?.auth.signOut()}>
              Sign out
            </Button>
          </>
        ) : (
          <>
            <p>
              {client
                ? "Sign in for lessons. The rest of the portfolio is open to everyone."
                : "Course sign-in is offline. You can still explore every project and drive the truck."}
            </p>
            <fieldset disabled={!client || busy} className="grid gap-3">
              <label>
                Email
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  required
                />
              </label>
              {!link && (
                <label>
                  Password
                  <input
                    type="password"
                    name="password"
                    autoComplete={join ? "new-password" : "current-password"}
                    required
                    minLength={join ? 12 : 1}
                  />
                </label>
              )}
              <Button type="submit">
                {join
                  ? "Create account"
                  : link
                    ? "Email me a sign-in link"
                    : "Sign in with password"}
              </Button>
              {!join && (
                <button
                  type="button"
                  className="access-link"
                  onClick={() => {
                    viaLink(!link);
                    msg("");
                  }}
                >
                  {link ? "Use my password" : "Use an email link instead"}
                </button>
              )}
              <button
                type="button"
                className="access-link"
                onClick={() => {
                  joining(!join);
                  viaLink(false);
                  msg("");
                }}
              >
                {join ? "Already registered? Sign in" : "Create an account"}
              </button>
              <div className="access-divider">or</div>
              {(["google", "github", "facebook"] as const).map((provider) => (
                <Button
                  key={provider}
                  disabled={!providers[provider]}
                  type="button"
                  variant="outline"
                  onClick={async () => {
                    wait(true);
                    try {
                      const r = await client?.auth.signInWithOAuth({
                        provider,
                        options: { redirectTo: location.origin + "/courses" },
                      });
                      if (r?.error) msg(r.error.message);
                    } catch {
                      msg("Couldn’t start sign-in. Please try again.");
                    } finally {
                      wait(false);
                    }
                  }}
                >
                  Continue with{" "}
                  {provider === "github"
                    ? "GitHub"
                    : provider === "google"
                      ? "Google"
                      : "Facebook"}
                  {!providers[provider] && " · unavailable"}
                </Button>
              ))}
            </fieldset>
            <a href="/work">Explore projects ↗</a>
          </>
        )}
        {status && <p role="status">{status}</p>}
        <a href="/admin">Admin sign in ↗</a>
      </form>
    </main>
  );
}
