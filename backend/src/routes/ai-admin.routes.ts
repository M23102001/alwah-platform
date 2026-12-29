import { Hono } from 'hono';
import { requireAuth } from '../middlewares/auth';
import { requireRole } from '../middlewares/rbac';
import type { Bindings, Variables } from '../types/env';
import { AppError, ok } from '../utils/response';

export const aiAdminRoutes = new Hono<{ Bindings: Bindings; Variables: Variables }>();

aiAdminRoutes.use('*', requireAuth(), requireRole('admin'));

// ── Knowledge Sources (Tafsir, Hidayat, Asbab al-Nuzul, Tajweed, Qiraat) ──
aiAdminRoutes.get('/sources', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT * FROM ai_knowledge_sources ORDER BY is_approved DESC, id ASC`
  ).all();
  return ok(c, { sources: res.results });
});

aiAdminRoutes.post('/sources', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    title?: string;
    author?: string;
    category?: string;
    edition_info?: string;
    content_summary?: string;
    is_approved?: boolean;
  };
  if (!body.title?.trim()) {
    throw new AppError('يرجى إدخال عنوان المرجع أو الكتاب', 400, 'INVALID_SOURCE');
  }

  const ins = await c.env.DB.prepare(
    `INSERT INTO ai_knowledge_sources (title, author, category, edition_info, content_summary, is_approved, created_by)
     VALUES (?, ?, ?, ?, ?, ?, ?)`
  )
    .bind(
      body.title.trim(),
      (body.author || '').trim(),
      (body.category || 'tafsir').trim(),
      (body.edition_info || '').trim(),
      (body.content_summary || '').trim(),
      body.is_approved === false ? 0 : 1,
      user.id
    )
    .run();

  await c.env.DB.prepare(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_type, target_id, details)
     VALUES (?, ?, ?, 'ADD_AI_SOURCE', 'ai_knowledge_sources', ?, ?)`
  )
    .bind(user.id, user.name, user.role, String(ins.meta.last_row_id), body.title.trim())
    .run()
    .catch(() => {});

  return ok(c, { id: ins.meta.last_row_id });
});

aiAdminRoutes.patch('/sources/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = (await c.req.json().catch(() => ({}))) as {
    is_approved?: boolean;
    is_favorite?: boolean;
    edition_info?: string;
    content_summary?: string;
  };

  await c.env.DB.prepare(
    `UPDATE ai_knowledge_sources
     SET is_approved = COALESCE(?, is_approved),
         is_favorite = COALESCE(?, is_favorite),
         edition_info = COALESCE(?, edition_info),
         content_summary = COALESCE(?, content_summary)
     WHERE id = ?`
  )
    .bind(
      body.is_approved === undefined ? null : body.is_approved ? 1 : 0,
      body.is_favorite === undefined ? null : body.is_favorite ? 1 : 0,
      body.edition_info ?? null,
      body.content_summary ?? null,
      id
    )
    .run();

  return ok(c, { updated: true });
});

// ── Knowledge Entries (Tafsir excerpts, Asbab al-Nuzul, Hidayat, Mutashabihat) ──
aiAdminRoutes.get('/entries', async (c) => {
  const type = c.req.query('entry_type');
  const surah = c.req.query('surah_number');
  let sql = `
    SELECT e.*, s.title AS source_title, s.author AS source_author, s.edition_info
    FROM ai_knowledge_entries e
    LEFT JOIN ai_knowledge_sources s ON s.id = e.source_id
    WHERE 1=1
  `;
  const binds: unknown[] = [];
  if (type) {
    sql += ` AND e.entry_type = ?`;
    binds.push(type);
  }
  if (surah) {
    sql += ` AND e.surah_number = ?`;
    binds.push(Number(surah));
  }
  sql += ` ORDER BY e.id DESC LIMIT 150`;

  const res = await c.env.DB.prepare(sql).bind(...binds).all();
  return ok(c, { entries: res.results });
});

aiAdminRoutes.post('/entries', async (c) => {
  const user = c.get('user');
  const body = (await c.req.json().catch(() => ({}))) as {
    source_id?: number | null;
    entry_type?: string;
    surah_number?: number | null;
    ayah_from?: number | null;
    ayah_to?: number | null;
    title?: string;
    content?: string;
    chain_or_grade?: string;
  };
  if (!body.title?.trim() || !body.content?.trim()) {
    throw new AppError('يرجى إدخال العنوان والمحتوى العلمي', 400, 'INVALID_ENTRY');
  }

  const ins = await c.env.DB.prepare(
    `INSERT INTO ai_knowledge_entries
     (source_id, entry_type, surah_number, ayah_from, ayah_to, title, content, chain_or_grade, is_approved)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`
  )
    .bind(
      body.source_id ?? null,
      (body.entry_type || 'tafsir').trim(),
      body.surah_number ?? null,
      body.ayah_from ?? null,
      body.ayah_to ?? null,
      body.title.trim(),
      body.content.trim(),
      (body.chain_or_grade || '').trim()
    )
    .run();

  await c.env.DB.prepare(
    `INSERT INTO audit_logs (user_id, user_name, user_role, action, target_type, target_id, details)
     VALUES (?, ?, ?, 'ADD_AI_ENTRY', 'ai_knowledge_entries', ?, ?)`
  )
    .bind(user.id, user.name, user.role, String(ins.meta.last_row_id), body.title.trim())
    .run()
    .catch(() => {});

  return ok(c, { id: ins.meta.last_row_id });
});

aiAdminRoutes.delete('/entries/:id', async (c) => {
  const id = Number(c.req.param('id'));
  await c.env.DB.prepare(`DELETE FROM ai_knowledge_entries WHERE id = ?`).bind(id).run();
  return ok(c, { deleted: true });
});

// ── Memorization Coaching Methods (Chunking, Association, Active Recall, etc.) ──
aiAdminRoutes.get('/methods', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT * FROM ai_memorization_methods ORDER BY sort_order ASC`
  ).all();
  return ok(c, { methods: res.results });
});

aiAdminRoutes.patch('/methods/:id', async (c) => {
  const id = Number(c.req.param('id'));
  const body = (await c.req.json().catch(() => ({}))) as {
    is_active?: boolean;
    description_ar?: string;
    prompt_instructions?: string;
  };

  await c.env.DB.prepare(
    `UPDATE ai_memorization_methods
     SET is_active = COALESCE(?, is_active),
         description_ar = COALESCE(?, description_ar),
         prompt_instructions = COALESCE(?, prompt_instructions)
     WHERE id = ?`
  )
    .bind(
      body.is_active === undefined ? null : body.is_active ? 1 : 0,
      body.description_ar ?? null,
      body.prompt_instructions ?? null,
      id
    )
    .run();

  return ok(c, { updated: true });
});

// ── Bot Interaction Review & Quality Rating ──
aiAdminRoutes.get('/logs', async (c) => {
  const res = await c.env.DB.prepare(
    `SELECT l.*, u.name AS user_name, u.role AS user_role
     FROM ai_interaction_logs l
     JOIN users u ON u.id = l.user_id
     ORDER BY l.id DESC
     LIMIT 100`
  ).all();
  return ok(c, { logs: res.results });
});

aiAdminRoutes.patch('/logs/:id/review', async (c) => {
  const user = c.get('user');
  const id = Number(c.req.param('id'));
  const body = (await c.req.json().catch(() => ({}))) as {
    admin_rating?: number;
    admin_review_note?: string;
  };

  await c.env.DB.prepare(
    `UPDATE ai_interaction_logs
     SET admin_rating = COALESCE(?, admin_rating),
         admin_review_note = COALESCE(?, admin_review_note),
         reviewed_by = ?
     WHERE id = ?`
  )
    .bind(body.admin_rating ?? null, body.admin_review_note ?? null, user.id, id)
    .run();

  return ok(c, { reviewed: true });
});
