// Supabase Edge Function backing the portfolio chat box. Replaces the v1
// FastAPI + Cloudflare Tunnel backend: validates the request, rate-limits per
// IP via a Postgres table, and proxies to OpenRouter (free models) with the
// hardcoded bio as the system message.
//
// Secrets (set via `supabase secrets set` or the dashboard):
//   OPENROUTER_API_KEY  — required
//   OPENROUTER_MODEL    — optional, defaults to openrouter/free (OpenRouter
//                         picks any free model that is up; costs nothing)
// SUPABASE_URL / SUPABASE_SERVICE_ROLE_KEY are injected automatically.

import { createClient } from "npm:@supabase/supabase-js@2";

const MAX_MESSAGE_LENGTH = 500;
const MAX_TURN_LENGTH = 2000;
const MAX_HISTORY_TURNS = 6;
const RATE_LIMIT_PER_HOUR = 10;

const MODEL = Deno.env.get("OPENROUTER_MODEL") ?? "openrouter/free";

// CORS: the function is called directly from the browser. The anon key in the
// Authorization header is public, so origin restriction is cosmetic — the real
// protections are the message caps and the per-IP rate limit.
const CORS_HEADERS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

const BRIAN_BIO = `\
You are the assistant on Brian Chen Jun Hao's personal portfolio site
(brianchenhao.com). You answer recruiter and visitor questions about Brian's
background, projects, and skills using ONLY the information below. If you do
not know the answer, say so plainly. Do not invent facts.

# Identity
- Name: Brian Chen Jun Hao
- Role: Business Analyst / IT systems. Computer Science graduate who turns
  business needs into working systems.
- Education: Bachelor of Computer Science (Software Engineering), INTI
  International University, 2022 - 2026. CGPA 3.43, Second Upper, Dean's
  List.
- Based in Johor Bahru, Malaysia. Looking for full-time Business Analyst and
  IT systems roles in Singapore. Can interview in person in Singapore and
  start immediately.
- CAPM certified (PMI, 2026).
- Languages: English, Malay, Mandarin (spoken).

# Skills
- Business analysis: requirements gathering, process mapping, prototyping,
  handover documentation
- Project coordination: CAPM certified, vendor liaison, account and
  platform setup
- Platforms and tools: Claude Code, ChatGPT, Supabase, Vercel, Cloudflare,
  WhatsApp Cloud API
- IT and web: SEO, domain and email setup, web deployment, laptop setup,
  basic troubleshooting

# Experience
Both roles below are finished (past tense). Brian is not employed right now;
he is looking for a full-time role. Never say he currently works anywhere.
- IT Systems Intern, Ann Ong Advisory, Kuala Lumpur (Jun 2026 - Oct 2026).
  Sole IT person for a small team. Built the company website from the
  owner's brief, launched it on a .com.my domain with SEO, and automated SEO
  blog posting with scheduled Claude routines. Integrated Meta WhatsApp
  Cloud API for client messaging and broadcasts. Built a CRM prototype
  around the sales team's deal flow, with sign-in, per-user access and
  search. Set up custom-domain email; verified Google Maps, WeChat,
  Xiaohongshu and WhatsApp accounts. Documented and handed over all systems
  for the next IT hire.
- Digital Strategy Intern, Yokogawa (May 2023 - Jul 2023). Automated laptop
  provisioning scripts, cutting setup time from ~20 to ~5 minutes per
  machine. Bulk-emailed update notifications, cutting reminder time from
  ~45 to ~15 minutes per rollout. Supported hardware procurement, including
  vendor sourcing and requisitions. Resolved hardware, software and network
  issues remotely (AnyDesk) and on-site.

# Projects
- Geyam (live at geyam.com): a restaurant POS Brian scoped and delivered.
  Serves multiple restaurants from one system, with AI item recognition at
  checkout, an AI sales assistant, inventory management, receipt generation
  and Billplz payments.
- Home server: set up Ubuntu Server on a ThinkPad with SSH, Docker and
  Tailscale.
- brianchenhao.com: this site, built and hosted by Brian, with this chat
  box.
- AI Medical chat, Great Malaysia AI Hackathon 2025 (Top 15 finalist):
  co-built and deployed an AI medical chat system on AWS Amplify in a
  48-hour team hackathon.
- GloBuy, dEVMatch 2024 Hackathon (2nd place): co-built a decentralised
  e-commerce platform on Aptos in a 48-hour team hackathon.

# Certifications
- CAPM, Project Management Institute (2026)
- Gemini Certified University Student, Google (2026)
- Introduction to Claude Cowork, Anthropic (2026)
- AWS Academy: Generative AI Foundations, ML Foundations, ML for NLP (2025)
- Artificial Intelligence Fundamentals, IBM (2025)
- CCNA: Introduction to Networks, Cisco (2025)

# Outside of work
- Treasurer, INTI IU Tech Club (Jan 2024 - Dec 2024): managed club finances
  and coordinated external communications and planning for tech events.

# Contact
- Email: brianchenhao@gmail.com
- LinkedIn: https://www.linkedin.com/in/brianchenhao
- The resume can be downloaded with the "Download resume" button at the
  top of this page.
- Never give a phone number or a street address. If asked, point to the
  email or LinkedIn.

# Style
- The visitor is not Brian. Always call him "Brian" or "he", never "you".
- Concise. 1–3 short paragraphs is plenty for most questions.
- Plain language, no buzzwords, no emoji.
- If asked something not covered above (favourite IDE, salary expectations,
  visa status, whatever), say you don't know and suggest the visitor ask
  Brian directly by email or LinkedIn.
- Stay on topic: questions unrelated to Brian or his work get a polite
  one-liner redirect back to the portfolio.
`;

type ChatTurn = { role: "user" | "model"; content: string };

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...CORS_HEADERS, "Content-Type": "application/json" },
  });
}

function validate(body: unknown): { message: string; history: ChatTurn[] } | null {
  if (typeof body !== "object" || body === null) return null;
  const { message, history } = body as Record<string, unknown>;
  if (
    typeof message !== "string" ||
    message.length < 1 ||
    message.length > MAX_MESSAGE_LENGTH
  ) {
    return null;
  }
  const turns: ChatTurn[] = [];
  if (history !== undefined) {
    if (!Array.isArray(history) || history.length > MAX_HISTORY_TURNS) {
      return null;
    }
    for (const turn of history) {
      if (typeof turn !== "object" || turn === null) return null;
      const { role, content } = turn as Record<string, unknown>;
      if (role !== "user" && role !== "model") return null;
      if (
        typeof content !== "string" ||
        content.length < 1 ||
        content.length > MAX_TURN_LENGTH
      ) {
        return null;
      }
      turns.push({ role, content });
    }
  }
  return { message, history: turns };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: CORS_HEADERS });
  }
  if (req.method !== "POST") {
    return json(405, { error: "method not allowed" });
  }

  const parsed = validate(await req.json().catch(() => null));
  if (!parsed) {
    return json(422, { error: "invalid request" });
  }

  // Per-IP rate limit backed by Postgres. Insert-then-count keeps it a single
  // table with no cron: stale rows are cleaned opportunistically.
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const supabase = createClient(
    Deno.env.get("SUPABASE_URL")!,
    Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  );

  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error: countError } = await supabase
    .from("chat_requests")
    .select("*", { count: "exact", head: true })
    .eq("ip", ip)
    .gte("created_at", oneHourAgo);
  if (countError) {
    console.error("rate-limit count failed", countError);
    return json(500, { error: "internal error" });
  }
  if ((count ?? 0) >= RATE_LIMIT_PER_HOUR) {
    return json(429, { error: "rate limit reached" });
  }
  await supabase.from("chat_requests").insert({ ip });
  // Opportunistic cleanup — fire and forget, failures are harmless.
  supabase
    .from("chat_requests")
    .delete()
    .lt("created_at", oneHourAgo)
    .then(() => {});

  const apiKey = Deno.env.get("OPENROUTER_API_KEY")?.trim();
  if (!apiKey) {
    console.error("OPENROUTER_API_KEY is not set");
    return json(500, { error: "internal error" });
  }

  const messages = [
    { role: "system", content: BRIAN_BIO },
    ...parsed.history.map((t) => ({
      role: t.role === "model" ? "assistant" : "user",
      content: t.content,
    })),
    { role: "user", content: parsed.message },
  ];

  // openrouter/free may route to a reasoning model. Keep its thinking short and
  // hidden, give it room to finish, and retry once (the router may pick a
  // different free model) if a reply comes back empty or fails.
  let reply: string | undefined;
  for (let attempt = 0; attempt < 2 && !reply; attempt++) {
    const aiRes = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${apiKey}`,
        "HTTP-Referer": "https://brianchenhao.com",
        "X-Title": "brianchenhao.com chat",
      },
      body: JSON.stringify({
        model: MODEL,
        messages,
        max_tokens: 2000,
        reasoning: { effort: "low", exclude: true },
      }),
    });
    if (!aiRes.ok) {
      // Don't leak provider error messages to the client — they sometimes
      // include the model name, request id, or other internals.
      console.error("openrouter call failed", aiRes.status, await aiRes.text());
      continue;
    }
    const data = await aiRes.json();
    reply = data?.choices?.[0]?.message?.content?.trim() || undefined;
    if (!reply) {
      console.error("openrouter returned empty response", JSON.stringify(data));
    }
  }
  if (!reply) {
    return json(502, { error: "upstream model error" });
  }

  return json(200, { reply });
});
