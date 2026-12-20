import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { SignJWT, importPKCS8 } from "https://esm.sh/jose@5.9.6";

const SUPABASE_URL = Deno.env.get("SUPABASE_URL")!;
const SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const db = createClient(SUPABASE_URL, SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// v24: the public address of the website (used to build the class link). Override with the SITE_URL secret if different.
const SITE_URL = (Deno.env.get("SITE_URL") || "https://csa-arihant.github.io/jain_pathshala").replace(/\/$/, "");
const classLink = (token: string) => `${SITE_URL}/live-class.html?r=${token}`;

const allowedOrigins = new Set([
  "https://csa-arihant.github.io",
  "http://localhost:8000",
  "http://127.0.0.1:8000",
]);
function cors(origin: string | null) {
  const allow = origin && allowedOrigins.has(origin) ? origin : "https://csa-arihant.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Vary": "Origin",
  };
}
function reply(body: unknown, status = 200, origin: string | null = null) {
  return new Response(JSON.stringify(body), {
    status, headers: { ...cors(origin), "Content-Type": "application/json" },
  });
}
const clean = (v: unknown, max = 200) => String(v ?? "").trim().slice(0, max);
const phoneOk = (v: string) => !v || /^[6-9]\d{9}$/.test(v);

async function ipFingerprint(req: Request) {
  // Supabase's edge gateway supplies the client address in these headers.
  const raw = (req.headers.get("cf-connecting-ip") || req.headers.get("x-real-ip") || req.headers.get("x-forwarded-for") || "unknown").split(",")[0].trim();
  const bytes = new TextEncoder().encode(raw + "|jain-pathshala-login-guard-v1");
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
async function guard(req: Request, action: "check" | "failure" | "success") {
  const hash = await ipFingerprint(req);
  const { data, error } = await db.rpc("login_ip_guard_action", { p_ip_hash: hash, p_action: action });
  if (error) throw error;
  return data as { blocked: boolean; retry_after_seconds?: number; block_level?: number };
}
function waitMessage(seconds: number, level = 1) {
  if (level >= 2 || seconds > 3600) return "इस IP से बार-बार गलत PIN दर्ज हुआ है। सुरक्षा हेतु लॉगिन 24 घंटे के लिए लॉक है।";
  const mins = Math.max(1, Math.ceil(seconds / 60));
  return `बहुत अधिक गलत PIN प्रयास। इस IP से लॉगिन ${mins} मिनट बाद उपलब्ध होगा।`;
}

async function verifyActor(body: any, req: Request) {
  const state = await guard(req, "check");
  if (state.blocked) throw new Error(waitMessage(state.retry_after_seconds || 600, state.block_level || 1));
  const role = body.role;
  const pin = clean(body.pin, 4);
  let actor: { role: "admin" | "teacher"; name: string; teacher?: any } | null = null;
  if (!/^\d{4}$/.test(pin)) {
    const failed = await guard(req, "failure");
    throw new Error(failed.blocked ? waitMessage(failed.retry_after_seconds || 600, failed.block_level || 1) : "Invalid PIN");
  }
  if (role === "admin") {
    const { data, error } = await db.from("admin_config").select("pin").limit(1).maybeSingle();
    if (!error && data && String(data.pin) === pin) actor = { role: "admin", name: "Admin" };
  } else if (role === "teacher") {
    // Teacher is identified by mobile number (preferred – no public name list) or, for
    // already-open sessions, by teacher_id. Two teachers may share a PIN, so PIN alone is never enough.
    const teacherId = clean(body.teacher_id, 80);
    const phone = clean(body.phone, 20).replace(/\D/g, "").slice(-10);
    let rows: any[] = [];
    if (teacherId) {
      const { data, error } = await db.from("teachers").select("id,salutation,name,pin").eq("id", teacherId).limit(1);
      if (!error && data) rows = data;
    } else if (/^[6-9]\d{9}$/.test(phone)) {
      const { data, error } = await db.from("teachers").select("id,salutation,name,pin,phone").eq("phone", phone).limit(2);
      if (!error && data && data.length === 1) rows = data; // ambiguous (duplicate) numbers are refused
    }
    const t = rows[0];
    if (t && String(t.pin) === pin) actor = { role: "teacher", name: `${t.salutation ?? ""} ${t.name ?? ""}`.trim(), teacher: { id: t.id, salutation: t.salutation, name: t.name } };
  }
  if (!actor) {
    const failed = await guard(req, "failure");
    throw new Error(failed.blocked ? waitMessage(failed.retry_after_seconds || 600, failed.block_level || 1) : "गलत PIN। कृपया पुनः प्रयास करें।");
  }
  await guard(req, "success");
  return actor;
}

// ── v23: parent-requested corrections to an existing student's details ──
const UPDATE_FIELDS: Record<string, number> = {
  name: 100, dob: 10, class: 40, gotra: 100, blood_group: 3, email: 150,
  father_name: 120, father_phone: 10, mother_name: 120, mother_phone: 10, address: 500,
};
const digits = (v: unknown) => String(v ?? "").replace(/\D/g, "");
const last4 = (v: unknown) => { const d = digits(v); return d.length >= 4 ? d.slice(-4) : ""; };

// Same check the parent portal uses: last 4 digits of the father's OR mother's registered mobile.
// If the student has no mobile on record the portal opens directly, so we allow it too —
// the request still needs Admin/Teacher approval before anything changes.
async function studentForParent(body: any) {
  const sid = clean(body.student_id, 60);
  if (!/^[0-9A-Za-z-]{1,60}$/.test(sid)) throw new Error("Invalid student reference");
  const { data, error } = await db.from("students")
    .select("id,name,dob,class,gotra,blood_group,email,father_name,father_phone,mother_name,mother_phone,address")
    .eq("id", sid).maybeSingle();
  if (error || !data) throw new Error("विद्यार्थी नहीं मिला।");
  const f = last4(data.father_phone), m = last4(data.mother_phone);
  const proof = clean(body.proof, 4);
  if ((f || m) && !((f && proof === f) || (m && proof === m))) {
    throw new Error("सत्यापन विफल। कृपया अभिभावक पोर्टल में दोबारा प्रवेश करें।");
  }
  return data as Record<string, any>;
}

// ── v24: JaaS (8x8 Jitsi as a Service) classes with server-signed tokens ──
// Secrets (Supabase → Edge Functions → Secrets): JAAS_KID = "<AppID>/<KeyID>" exactly as shown on the JaaS
// "API keys" page, JAAS_PRIVATE_KEY = the downloaded private key (PEM). Neither ever reaches the browser.
async function signJaasToken(roomName: string, name: string, userId: string, moderator: boolean) {
  const kid = (Deno.env.get("JAAS_KID") || "").trim();
  const pem = (Deno.env.get("JAAS_PRIVATE_KEY") || "").replace(/\\n/g, "\n").trim();
  if (!kid.includes("/") || !pem) throw new Error("ऑनलाइन कक्षा अभी सेट नहीं है (JaaS keys जोड़ना बाकी है)।");
  const appId = kid.split("/")[0];
  const key = await importPKCS8(pem, "RS256");
  const now = Math.floor(Date.now() / 1000);
  const jwt = await new SignJWT({
    room: roomName,
    context: {
      user: { id: userId, name, avatar: "", email: "", moderator: moderator ? "true" : "false" },
      features: { livestreaming: "false", recording: "false", "outbound-call": "false", transcription: "false" },
    },
  }).setProtectedHeader({ alg: "RS256", kid, typ: "JWT" })
    .setIssuer("chat").setAudience("jitsi").setSubject(appId)
    .setNotBefore(now - 30).setIssuedAt(now).setExpirationTime(now + 4 * 60 * 60)
    .sign(key);
  return { jwt, appId };
}
async function classByToken(token: string) {
  if (!/^[0-9a-f-]{36}$/i.test(token)) throw new Error("कक्षा का link सही नहीं है।");
  const { data, error } = await db.from("online_classes")
    .select("id,title,start_at,duration_minutes,teacher_id,teacher_name,room_token,status")
    .eq("room_token", token).maybeSingle();
  if (error || !data || data.status === "cancelled") throw new Error("यह कक्षा उपलब्ध नहीं है (रद्द हो चुकी या link गलत)।");
  return data as Record<string, any>;
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin");
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors(origin) });
  if (req.method !== "POST") return reply({ error: "Method not allowed" }, 405, origin);

  try {
    const body = await req.json();
    const action = clean(body.action, 20);

    if (action === "submit") {
      // Honeypot field; silently reject automated form submissions.
      if (clean(body.website, 200)) return reply({ ok: true, reference: "received" }, 200, origin);

      const name = clean(body.name, 100);
      const salutation = clean(body.salutation, 2);
      const fatherPhone = clean(body.father_phone, 10);
      const motherPhone = clean(body.mother_phone, 10);
      if (!name || !["Mr", "Ms"].includes(salutation)) {
        return reply({ error: "Student name and gender are required" }, 400, origin);
      }
      if (!fatherPhone && !motherPhone) {
        return reply({ error: "At least one parent mobile number is required" }, 400, origin);
      }
      if (!phoneOk(fatherPhone) || !phoneOk(motherPhone)) {
        return reply({ error: "Enter a valid 10-digit Indian mobile number" }, 400, origin);
      }
      const email = clean(body.email, 150);
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return reply({ error: "Enter a valid email address" }, 400, origin);
      }
      const dob = clean(body.dob, 10);
      if (dob && !/^\d{4}-\d{2}-\d{2}$/.test(dob)) {
        return reply({ error: "Invalid date of birth" }, 400, origin);
      }

      const payload = {
        salutation, name, dob: dob || null, class: clean(body.class, 40) || null,
        gotra: clean(body.gotra, 100) || null, blood_group: clean(body.blood_group, 3) || null,
        school_name: clean(body.school_name, 150) || null, email: email || null,
        father_name: clean(body.father_name, 120) || null, father_phone: fatherPhone || null,
        mother_name: clean(body.mother_name, 120) || null, mother_phone: motherPhone || null,
        address: clean(body.address, 500) || null, parent_note: clean(body.parent_note, 1000) || null,
      };
      const { data, error } = await db.from("parent_registration_requests")
        .insert(payload).select("id,created_at").single();
      if (error) throw error;
      return reply({ ok: true, reference: String(data.id).slice(0, 8).toUpperCase() }, 201, origin);
    }

    if (action === "login") {
      const actor = await verifyActor(body, req);
      return reply({ ok: true, role: actor.role, teacher: actor.teacher || null }, 200, origin);
    }

    if (["list", "approve", "reject"].includes(action)) {
      const actor = await verifyActor(body, req);
      if (action === "list") {
        const { data, error } = await db.from("parent_registration_requests")
          .select("id,salutation,name,dob,class,gotra,blood_group,school_name,email,father_name,father_phone,mother_name,mother_phone,address,parent_note,status,created_at")
          .eq("status", "pending").order("created_at", { ascending: true }).limit(200);
        if (error) throw error;
        return reply({ requests: data ?? [] }, 200, origin);
      }
      const requestId = clean(body.request_id, 50);
      if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
        return reply({ error: "Invalid application reference" }, 400, origin);
      }
      if (action === "approve") {
        const { data, error } = await db.rpc("approve_parent_registration", {
          p_request_id: requestId, p_reviewed_by: actor.name, p_reviewed_role: actor.role,
        });
        if (error) throw error;
        return reply({ ok: true, result: data }, 200, origin);
      }
      const { data: current, error: readError } = await db.from("parent_registration_requests")
        .select("id,status").eq("id", requestId).maybeSingle();
      if (readError || !current) throw new Error("Application not found");
      if (current.status !== "pending") throw new Error("Application is no longer pending");
      const { error } = await db.from("parent_registration_requests").update({
        status: "rejected", reviewed_by: actor.name, reviewed_role: actor.role,
        reviewed_at: new Date().toISOString(),
      }).eq("id", requestId).eq("status", "pending");
      if (error) throw error;
      return reply({ ok: true }, 200, origin);
    }

    // Online Jain Pathshala: every operation re-verifies the existing Admin/Teacher PIN.
    if (action === "online_create") {
      const actor = await verifyActor(body, req);
      if (actor.role !== "teacher" || !actor.teacher?.id) {
        return reply({ error: "केवल शिक्षक Live Class Schedule कर सकते हैं।" }, 403, origin);
      }
      const title = clean(body.title, 100);
      const startAt = clean(body.start_at, 40);
      const duration = Number(body.duration_minutes || 60);
      const parsed = new Date(startAt);
      if (!title) return reply({ error: "कक्षा का नाम आवश्यक है।" }, 400, origin);
      if (!startAt || Number.isNaN(parsed.getTime()) || parsed.getTime() <= Date.now() ||
          parsed.getTime() > Date.now() + 90 * 24 * 60 * 60 * 1000) {
        return reply({ error: "कृपया अगले 90 दिनों के भीतर भविष्य की तारीख और समय चुनें।" }, 400, origin);
      }
      if (!Number.isInteger(duration) || duration < 15 || duration > 95) {
        return reply({ error: "कक्षा की अवधि 15 से 95 मिनट के बीच होनी चाहिए।" }, 400, origin);
      }
      const roomToken = crypto.randomUUID();
      const { data, error } = await db.from("online_classes").insert({
        title,
        start_at: parsed.toISOString(),
        duration_minutes: duration,
        teacher_id: actor.teacher.id,
        teacher_name: actor.name,
        room_token: roomToken,
        status: "scheduled"
      }).select("id,title,start_at,duration_minutes,teacher_name,room_token,status").single();
      if (error) throw error;
      return reply({
        ok: true,
        class: { ...data, join_url: classLink(roomToken) }
      }, 201, origin);
    }

    if (action === "online_list") {
      const actor = await verifyActor(body, req);
      let query = db.from("online_classes")
        .select("id,title,start_at,duration_minutes,teacher_id,teacher_name,room_token,status,created_at")
        .neq("status", "cancelled")
        .gte("start_at", new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString())
        .order("start_at", { ascending: true })
        .limit(100);
      if (actor.role === "teacher" && actor.teacher?.id) query = query.eq("teacher_id", actor.teacher.id);
      const { data, error } = await query;
      if (error) throw error;
      const classes = (data ?? []).map((c: any) => ({
        ...c,
        join_url: classLink(c.room_token)
      }));
      return reply({ ok: true, classes }, 200, origin);
    }

    if (action === "online_cancel") {
      const actor = await verifyActor(body, req);
      const classId = clean(body.class_id, 50);
      if (!/^[0-9a-f-]{36}$/i.test(classId)) {
        return reply({ error: "Invalid class reference" }, 400, origin);
      }
      let lookup = db.from("online_classes").select("id,teacher_id,status").eq("id", classId).maybeSingle();
      const { data: current, error: lookupError } = await lookup;
      if (lookupError || !current) return reply({ error: "कक्षा नहीं मिली।" }, 404, origin);
      if (actor.role !== "admin" && current.teacher_id !== actor.teacher?.id) {
        return reply({ error: "आप इस कक्षा को Cancel नहीं कर सकते।" }, 403, origin);
      }
      if (current.status === "cancelled") return reply({ ok: true }, 200, origin);
      const { error } = await db.from("online_classes").update({ status: "cancelled" }).eq("id", classId);
      if (error) throw error;
      return reply({ ok: true }, 200, origin);
    }

    if (["list", "approve", "reject"].includes(action)) {
      const actor = await verifyActor(body, req);
      if (action === "list") {
        const { data, error } = await db.from("parent_registration_requests")
          .select("id,salutation,name,dob,class,gotra,blood_group,school_name,email,father_name,father_phone,mother_name,mother_phone,address,parent_note,status,created_at")
          .eq("status", "pending").order("created_at", { ascending: true }).limit(200);
        if (error) throw error;
        return reply({ requests: data ?? [] }, 200, origin);
      }
      const requestId = clean(body.request_id, 50);
      if (!/^[0-9a-f-]{36}$/i.test(requestId)) {
        return reply({ error: "Invalid application reference" }, 400, origin);
      }
      if (action === "approve") {
        const { data, error } = await db.rpc("approve_parent_registration", {
          p_request_id: requestId, p_reviewed_by: actor.name, p_reviewed_role: actor.role,
        });
        if (error) throw error;
        return reply({ ok: true, result: data }, 200, origin);
      }
      const { data: current, error: readError } = await db.from("parent_registration_requests")
        .select("id,status").eq("id", requestId).maybeSingle();
      if (readError || !current) throw new Error("Application not found");
      if (current.status !== "pending") throw new Error("Application is no longer pending");
      const { error } = await db.from("parent_registration_requests").update({
        status: "rejected", reviewed_by: actor.name, reviewed_role: actor.role,
        reviewed_at: new Date().toISOString(),
      }).eq("id", requestId).eq("status", "pending");
      if (error) throw error;
      return reply({ ok: true }, 200, origin);
    }

    // ── v23 actions ──
    if (action === "update_submit") {
      const st = await studentForParent(body);
      const raw = body.fields && typeof body.fields === "object" ? body.fields : {};
      const proposed: Record<string, string> = {};
      const previous: Record<string, string> = {};
      for (const [k, max] of Object.entries(UPDATE_FIELDS)) {
        if (!(k in raw)) continue;
        const nv = clean(raw[k], max);
        const ov = String(st[k] ?? "").trim();
        const same = k.endsWith("_phone") ? nv === digits(ov).slice(-10) : nv === ov;
        if (same) continue;
        proposed[k] = nv;
        previous[k] = ov;
      }
      if (!Object.keys(proposed).length) return reply({ error: "कोई बदलाव नहीं मिला।" }, 400, origin);
      if ("name" in proposed && !proposed.name) return reply({ error: "नाम खाली नहीं हो सकता।" }, 400, origin);
      if (proposed.dob && !/^\d{4}-\d{2}-\d{2}$/.test(proposed.dob)) return reply({ error: "जन्म तिथि सही नहीं है।" }, 400, origin);
      if (proposed.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(proposed.email)) return reply({ error: "सही Email दर्ज करें।" }, 400, origin);
      for (const k of ["father_phone", "mother_phone"]) {
        if (k in proposed && !phoneOk(proposed[k])) return reply({ error: "10 अंकों का सही मोबाइल नंबर दर्ज करें।" }, 400, origin);
      }
      const fp = "father_phone" in proposed ? proposed.father_phone : digits(st.father_phone).slice(-10);
      const mp = "mother_phone" in proposed ? proposed.mother_phone : digits(st.mother_phone).slice(-10);
      if (!fp && !mp) return reply({ error: "कम से कम एक अभिभावक का मोबाइल नंबर रखना आवश्यक है।" }, 400, origin);

      const { data: pending } = await db.from("student_update_requests")
        .select("id").eq("student_id", String(st.id)).eq("status", "pending").limit(1);
      if (pending && pending.length) {
        return reply({ error: "पिछला बदलाव अनुरोध अभी स्वीकृति के लिए लंबित है।" }, 400, origin);
      }
      const { data, error } = await db.from("student_update_requests").insert({
        student_id: String(st.id), student_name: st.name, proposed, previous,
        parent_note: clean(body.parent_note, 500) || null,
      }).select("id").single();
      if (error) throw error;
      return reply({ ok: true, reference: String(data.id).slice(0, 8).toUpperCase() }, 201, origin);
    }

    if (action === "update_status") {
      const st = await studentForParent(body);
      const { data, error } = await db.from("student_update_requests")
        .select("status,created_at,reviewed_at,rejection_reason")
        .eq("student_id", String(st.id)).order("created_at", { ascending: false }).limit(1);
      if (error) throw error;
      return reply({ ok: true, latest: data?.[0] ?? null }, 200, origin);
    }

    if (["update_list", "update_approve", "update_reject"].includes(action)) {
      const actor = await verifyActor(body, req);
      if (action === "update_list") {
        const { data, error } = await db.from("student_update_requests")
          .select("id,student_id,student_name,proposed,previous,parent_note,created_at")
          .eq("status", "pending").order("created_at", { ascending: true }).limit(200);
        if (error) throw error;
        return reply({ requests: data ?? [] }, 200, origin);
      }
      const requestId = clean(body.request_id, 50);
      if (!/^[0-9a-f-]{36}$/i.test(requestId)) return reply({ error: "Invalid request reference" }, 400, origin);
      if (action === "update_approve") {
        const { data, error } = await db.rpc("approve_student_update", {
          p_request_id: requestId, p_reviewed_by: actor.name, p_reviewed_role: actor.role,
        });
        if (error) throw error;
        return reply({ ok: true, result: data }, 200, origin);
      }
      const { data: current, error: readError } = await db.from("student_update_requests")
        .select("id,status").eq("id", requestId).maybeSingle();
      if (readError || !current) throw new Error("Request not found");
      if (current.status !== "pending") throw new Error("Request is no longer pending");
      const { error } = await db.from("student_update_requests").update({
        status: "rejected", reviewed_by: actor.name, reviewed_role: actor.role,
        reviewed_at: new Date().toISOString(), rejection_reason: clean(body.reason, 300) || null,
      }).eq("id", requestId).eq("status", "pending");
      if (error) throw error;
      return reply({ ok: true }, 200, origin);
    }

    // ── v24 actions: JaaS class join + safety reports ──
    if (action === "live_join") {
      const c = await classByToken(clean(body.room_token, 50));
      const start = new Date(c.start_at).getTime();
      const end = start + Number(c.duration_minutes || 60) * 60000;
      const roomName = `JainPathshala-${c.room_token}`;
      let name = clean(body.name, 60);
      let moderator = false;
      let userId = crypto.randomUUID();
      if (clean(body.as, 12) === "moderator") {
        const actor = await verifyActor(body, req);
        if (actor.role === "teacher" && actor.teacher?.id !== c.teacher_id) {
          return reply({ error: "यह कक्षा किसी और शिक्षक की है।" }, 403, origin);
        }
        moderator = true;
        name = actor.name || "शिक्षक";
        userId = `${actor.role}-${actor.teacher?.id ?? "admin"}`;
        if (Date.now() < start - 120 * 60000 || Date.now() > end + 120 * 60000) {
          return reply({ error: "कक्षा का समय नहीं है।" }, 400, origin);
        }
      } else {
        if (!name) return reply({ error: "कृपया अपना नाम लिखें।" }, 400, origin);
        if (Date.now() < start - 30 * 60000) return reply({ error: "कक्षा अभी शुरू नहीं हुई। कक्षा से 30 मिनट पहले से जुड़ सकते हैं।" }, 400, origin);
        if (Date.now() > end + 60 * 60000) return reply({ error: "यह कक्षा समाप्त हो चुकी है।" }, 400, origin);
      }
      const { jwt, appId } = await signJaasToken(roomName, name, userId, moderator);
      return reply({ ok: true, jwt, app_id: appId, room: roomName, display_name: name, moderator, title: c.title, teacher: c.teacher_name }, 200, origin);
    }

    if (action === "incident_submit") {
      const c = await classByToken(clean(body.room_token, 50));
      const note = clean(body.note, 500);
      if (note.length < 3) return reply({ error: "कृपया घटना संक्षेप में लिखें।" }, 400, origin);
      const since = new Date(Date.now() - 60 * 60000).toISOString();
      const { count } = await db.from("class_incidents").select("id", { count: "exact", head: true })
        .eq("class_id", String(c.id)).gte("created_at", since);
      if ((count ?? 0) >= 30) return reply({ error: "बहुत अधिक रिपोर्ट। कृपया शिक्षक/Admin को सीधे बताएँ।" }, 429, origin);
      const { error } = await db.from("class_incidents").insert({
        class_id: String(c.id), class_title: c.title,
        reporter_name: clean(body.name, 60) || null,
        reporter_role: clean(body.role, 12) === "teacher" ? "teacher" : "participant", note,
      });
      if (error) throw error;
      return reply({ ok: true }, 201, origin);
    }

    if (action === "incident_list" || action === "incident_close") {
      const actor = await verifyActor(body, req);
      if (action === "incident_list") {
        const { data, error } = await db.from("class_incidents")
          .select("id,class_title,reporter_name,reporter_role,note,created_at")
          .eq("status", "open").order("created_at", { ascending: false }).limit(100);
        if (error) throw error;
        return reply({ incidents: data ?? [] }, 200, origin);
      }
      const id = clean(body.id, 50);
      if (!/^[0-9a-f-]{36}$/i.test(id)) return reply({ error: "Invalid reference" }, 400, origin);
      const { error } = await db.from("class_incidents").update({
        status: "closed", closed_by: actor.name, closed_at: new Date().toISOString(),
      }).eq("id", id).eq("status", "open");
      if (error) throw error;
      return reply({ ok: true }, 200, origin);
    }

    return reply({ error: "Unknown action" }, 400, origin);
  } catch (err) {
    console.error("parent-registration error:", err);
    const message = err instanceof Error ? err.message : "Unexpected server error";
    const locked = /लॉक|बाद होगा|बाद उपलब्ध|24 घंटे|मिनट बाद/.test(message);
    return reply({ error: message }, locked ? 429 : 400, origin);
  }
});
