const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const { z } = require("zod");

const app = express();
app.disable("x-powered-by");
app.use(helmet());
app.use(cors({ origin: process.env.CORS_ORIGIN || "http://localhost:3000", credentials: true }));
app.use(express.json({ limit: "1mb" }));

app.use((req, res, next) => {
  req.requestId = req.headers["x-request-id"] || crypto.randomUUID();
  res.setHeader("x-request-id", req.requestId);
  res.setHeader("cache-control", "no-store");
  next();
});

const ACCESS_SECRET = process.env.JWT_SECRET || "development-only-access-secret-change-me";
const REFRESH_SECRET = process.env.REFRESH_SECRET || "development-only-refresh-secret-change-me";
const organizations = new Map([
  ["org-demo", { id: "org-demo", name: "Demo Organization", status: "active" }],
  ["org-other", { id: "org-other", name: "Other Organization", status: "active" }]
]);
const users = new Map();
const memberships = new Map([
  ["u-owner", ["org-demo"]],
  ["u-member", ["org-demo"]],
  ["u-auditor", ["org-demo"]]
]);
const roles = new Map([
  ["u-owner:org-demo", "owner"],
  ["u-member:org-demo", "team_member"],
  ["u-auditor:org-demo", "auditor"]
]);
const projects = new Map([
  ["project-demo", { id: "project-demo", organizationId: "org-demo", name: "Platform Launch", status: "active", version: 1 }]
]);
const milestones = new Map();
const teams = new Map([["team-demo", { id: "team-demo", organizationId: "org-demo", name: "Delivery Team", memberIds: ["u-owner", "u-member"] }]]);
const tasks = new Map([
  ["task-demo", { id: "task-demo", organizationId: "org-demo", projectId: "project-demo", title: "Prepare release", status: "todo", assigneeId: "u-member", dueAt: null, version: 1 }]
]);
const comments = new Map();
const attachments = new Map();
const invitations = new Map();
const auditEvents = [];
const processedJobs = new Map();
const refreshTokens = new Map();

async function seedUsers() {
  users.set("u-owner", { id: "u-owner", email: "owner@worksphere.test", passwordHash: await bcrypt.hash("Owner123!", 4), name: "Demo Owner" });
  users.set("u-member", { id: "u-member", email: "member@worksphere.test", passwordHash: await bcrypt.hash("Member123!", 4), name: "Demo Member" });
  users.set("u-auditor", { id: "u-auditor", email: "auditor@worksphere.test", passwordHash: await bcrypt.hash("Auditor123!", 4), name: "Demo Auditor" });
}
seedUsers();

const error = (res, status, code, message, req) =>
  res.status(status).json({ error: { code, message, requestId: req.requestId } });

function audit(req, organizationId, action, entityType, entityId, before = null, after = null) {
  auditEvents.push({
    id: crypto.randomUUID(), organizationId, actorId: req.user?.id || null,
    action, entityType, entityId, before, after,
    requestId: req.requestId, createdAt: new Date().toISOString()
  });
}

function accessToken(user, organizationId, role) {
  return jwt.sign({ sub: user.id, email: user.email, organizationId, role }, ACCESS_SECRET, { expiresIn: "15m", issuer: "worksphere" });
}

function authenticate(req, res, next) {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) return error(res, 401, "UNAUTHORIZED", "Bearer access token is required", req);
  try {
    req.user = jwt.verify(header.slice(7), ACCESS_SECRET, { issuer: "worksphere" });
    next();
  } catch {
    return error(res, 401, "UNAUTHORIZED", "Access token is missing, expired, or invalid", req);
  }
}

function tenantContext(req, res, next) {
  const organizationId = req.headers["x-organization-id"];
  if (!organizationId || !organizations.has(organizationId))
    return error(res, 403, "FORBIDDEN", "A valid organization context is required", req);
  if (!memberships.get(req.user.sub)?.includes(organizationId))
    return error(res, 403, "FORBIDDEN", "You are not a member of this organization", req);
  req.organizationId = organizationId;
  req.role = roles.get(`${req.user.sub}:${organizationId}`) || req.user.role;
  next();
}

function permit(...allowed) {
  return (req, res, next) => allowed.includes(req.role) ? next()
    : error(res, 403, "FORBIDDEN", "Your role cannot perform this operation", req);
}

function paginated(req, rows) {
  const page = Math.max(1, Number.parseInt(req.query.page || "1", 10));
  const limit = Math.min(100, Math.max(1, Number.parseInt(req.query.limit || "20", 10)));
  const start = (page - 1) * limit;
  return { data: rows.slice(start, start + limit), pagination: { page, limit, total: rows.length } };
}

app.get("/health", (_req, res) => res.json({ status: "ok" }));
app.get("/ready", (_req, res) => res.json({
  status: "ready",
  dependencies: { database: process.env.DATABASE_URL ? "configured" : "demo_memory", redis: process.env.REDIS_URL ? "configured" : "demo_memory" }
}));

app.post("/api/v1/auth/login", async (req, res) => {
  const parsed = z.object({ email: z.string().email(), password: z.string().min(8), organizationId: z.string().optional() }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid login data", req);
  const user = [...users.values()].find((candidate) => candidate.email === parsed.data.email);
  if (!user || !(await bcrypt.compare(parsed.data.password, user.passwordHash)))
    return error(res, 401, "UNAUTHORIZED", "Invalid email or password", req);

  const organizationId = parsed.data.organizationId || memberships.get(user.id)?.[0];
  const role = roles.get(`${user.id}:${organizationId}`);
  if (!organizationId || !role) return error(res, 403, "FORBIDDEN", "No organization membership", req);
  const refreshId = crypto.randomUUID();
  const refreshToken = jwt.sign({ sub: user.id, jti: refreshId, organizationId }, REFRESH_SECRET, { expiresIn: "7d", issuer: "worksphere" });
  refreshTokens.set(refreshId, { userId: user.id, organizationId, revoked: false, replacedBy: null });
  res.json({ data: { accessToken: accessToken(user, organizationId, role), refreshToken, expiresIn: 900, user: { id: user.id, email: user.email, name: user.name }, organizationId, role } });
});

app.post("/api/v1/auth/refresh", (req, res) => {
  const parsed = z.object({ refreshToken: z.string().min(20) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Refresh token is required", req);
  try {
    const payload = jwt.verify(parsed.data.refreshToken, REFRESH_SECRET, { issuer: "worksphere" });
    const stored = refreshTokens.get(payload.jti);
    if (!stored || stored.revoked || stored.userId !== payload.sub)
      return error(res, 401, "UNAUTHORIZED", "Refresh token is revoked or invalid", req);
    stored.revoked = true;
    const replacementId = crypto.randomUUID();
    stored.replacedBy = replacementId;
    const user = users.get(payload.sub);
    const role = roles.get(`${payload.sub}:${payload.organizationId}`);
    const newRefreshToken = jwt.sign({ sub: payload.sub, jti: replacementId, organizationId: payload.organizationId }, REFRESH_SECRET, { expiresIn: "7d", issuer: "worksphere" });
    refreshTokens.set(replacementId, { userId: payload.sub, organizationId: payload.organizationId, revoked: false, replacedBy: null });
    res.json({ data: { accessToken: accessToken(user, payload.organizationId, role), refreshToken: newRefreshToken, expiresIn: 900 } });
  } catch {
    return error(res, 401, "UNAUTHORIZED", "Refresh token is invalid or expired", req);
  }
});

app.post("/api/v1/auth/logout", (req, res) => {
  const parsed = z.object({ refreshToken: z.string().min(20) }).safeParse(req.body);
  if (parsed.success) {
    try {
      const payload = jwt.verify(parsed.data.refreshToken, REFRESH_SECRET, { issuer: "worksphere" });
      const stored = refreshTokens.get(payload.jti);
      if (stored) stored.revoked = true;
    } catch {}
  }
  res.json({ data: { loggedOut: true } });
});

app.use(authenticate);

app.post("/api/v1/organizations", tenantContext, permit("owner"), (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2).max(100) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid organization data", req);
  const organization = { id: crypto.randomUUID(), name: parsed.data.name, status: "active" };
  organizations.set(organization.id, organization);
  audit(req, organization.id, "organization.created", "organization", organization.id, null, organization);
  res.status(201).json({ data: organization });
});

app.get("/api/v1/organizations/:id", tenantContext, (req, res) => {
  if (req.params.id !== req.organizationId) return error(res, 404, "NOT_FOUND", "Organization not found", req);
  res.json({ data: organizations.get(req.organizationId) });
});

app.get("/api/v1/teams", tenantContext, (req, res) =>
  res.json(paginated(req, [...teams.values()].filter((team) => team.organizationId === req.organizationId))));

app.post("/api/v1/teams", tenantContext, permit("owner", "project_manager"), (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2).max(100), memberIds: z.array(z.string()).default([]) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid team data", req);
  const team = { id: crypto.randomUUID(), organizationId: req.organizationId, name: parsed.data.name, memberIds: parsed.data.memberIds };
  teams.set(team.id, team);
  audit(req, req.organizationId, "team.created", "team", team.id, null, team);
  res.status(201).json({ data: team });
});

app.post("/api/v1/invitations", tenantContext, permit("owner", "project_manager"), (req, res) => {
  const parsed = z.object({ email: z.string().email(), role: z.enum(["project_manager", "team_member", "auditor"]) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid invitation", req);
  const invitation = { id: crypto.randomUUID(), organizationId: req.organizationId, email: parsed.data.email, role: parsed.data.role, status: "pending" };
  invitations.set(invitation.id, invitation);
  audit(req, req.organizationId, "invitation.created", "invitation", invitation.id, null, invitation);
  res.status(201).json({ data: invitation });
});

app.get("/api/v1/projects", tenantContext, (req, res) =>
  res.json(paginated(req, [...projects.values()].filter((project) => project.organizationId === req.organizationId))));

app.post("/api/v1/projects", tenantContext, permit("owner", "project_manager"), (req, res) => {
  const parsed = z.object({ name: z.string().trim().min(2).max(200) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid project data", req);
  const project = { id: crypto.randomUUID(), organizationId: req.organizationId, name: parsed.data.name, status: "active", version: 1 };
  projects.set(project.id, project);
  audit(req, req.organizationId, "project.created", "project", project.id, null, project);
  res.status(201).json({ data: project });
});

app.post("/api/v1/projects/:projectId/milestones", tenantContext, permit("owner", "project_manager"), (req, res) => {
  const project = projects.get(req.params.projectId);
  if (!project || project.organizationId !== req.organizationId) return error(res, 404, "NOT_FOUND", "Project not found", req);
  const parsed = z.object({ name: z.string().trim().min(2).max(200), dueAt: z.string().datetime().nullable().optional() }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid milestone data", req);
  const milestone = { id: crypto.randomUUID(), organizationId: req.organizationId, projectId: project.id, name: parsed.data.name, dueAt: parsed.data.dueAt || null };
  milestones.set(milestone.id, milestone);
  audit(req, req.organizationId, "milestone.created", "milestone", milestone.id, null, milestone);
  res.status(201).json({ data: milestone });
});

app.post("/api/v1/projects/:projectId/tasks", tenantContext, permit("owner", "project_manager"), (req, res) => {
  const project = projects.get(req.params.projectId);
  if (!project || project.organizationId !== req.organizationId) return error(res, 404, "NOT_FOUND", "Project not found", req);
  const parsed = z.object({ title: z.string().trim().min(1).max(200), assigneeId: z.string().nullable().optional(), dueAt: z.string().datetime().nullable().optional() }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid task data", req);
  const task = { id: crypto.randomUUID(), organizationId: req.organizationId, projectId: project.id, title: parsed.data.title, status: "todo", assigneeId: parsed.data.assigneeId || null, dueAt: parsed.data.dueAt || null, version: 1 };
  tasks.set(task.id, task);
  audit(req, req.organizationId, "task.created", "task", task.id, null, task);
  res.status(201).json({ data: task });
});

app.get("/api/v1/tasks", tenantContext, (req, res) => {
  const visible = [...tasks.values()].filter((task) => task.organizationId === req.organizationId);
  res.json(paginated(req, visible));
});

app.put("/api/v1/tasks/:id", tenantContext, (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task || task.organizationId !== req.organizationId) return error(res, 404, "NOT_FOUND", "Task not found", req);
  if (req.role === "auditor") return error(res, 403, "FORBIDDEN", "Auditors cannot modify tasks", req);
  if (req.role === "team_member" && task.assigneeId !== req.user.sub && task.assigneeId !== null)
    return error(res, 403, "FORBIDDEN", "Team members can only update assigned tasks", req);
  const parsed = z.object({ title: z.string().trim().min(1).max(200).optional(), status: z.enum(["todo", "in_progress", "done"]).optional(), assigneeId: z.string().nullable().optional(), dueAt: z.string().datetime().nullable().optional(), version: z.number().int().positive() }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid task update", req);
  if (parsed.data.version !== task.version) return error(res, 409, "CONFLICT", "Task changed by another user. Refresh and retry.", req);
  const before = { ...task };
  Object.assign(task, { title: parsed.data.title ?? task.title, status: parsed.data.status ?? task.status, assigneeId: parsed.data.assigneeId ?? task.assigneeId, dueAt: parsed.data.dueAt ?? task.dueAt, version: task.version + 1 });
  audit(req, req.organizationId, "task.updated", "task", task.id, before, { ...task });
  res.json({ data: task });
});

app.get("/api/v1/tasks/:id/comments", tenantContext, (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task || task.organizationId !== req.organizationId) return error(res, 404, "NOT_FOUND", "Task not found", req);
  res.json(paginated(req, [...comments.values()].filter((comment) => comment.taskId === task.id)));
});

app.post("/api/v1/tasks/:id/comments", tenantContext, permit("owner", "project_manager", "team_member"), (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task || task.organizationId !== req.organizationId) return error(res, 404, "NOT_FOUND", "Task not found", req);
  const parsed = z.object({ body: z.string().trim().min(1).max(5000) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Comment is invalid", req);
  const comment = { id: crypto.randomUUID(), organizationId: req.organizationId, taskId: task.id, authorId: req.user.sub, body: parsed.data.body, createdAt: new Date().toISOString() };
  comments.set(comment.id, comment);
  audit(req, req.organizationId, "comment.created", "comment", comment.id, null, comment);
  res.status(201).json({ data: comment });
});

app.post("/api/v1/tasks/:id/attachments", tenantContext, permit("owner", "project_manager", "team_member"), (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task || task.organizationId !== req.organizationId) return error(res, 404, "NOT_FOUND", "Task not found", req);
  const parsed = z.object({ originalName: z.string().trim().min(1).max(255), mimeType: z.string().regex(/^[a-z]+\/[a-z0-9.+-]+$/i), sizeBytes: z.number().int().min(0).max(10 * 1024 * 1024) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Attachment metadata is invalid", req);
  const attachment = { id: crypto.randomUUID(), organizationId: req.organizationId, taskId: task.id, objectKey: `tenant/${req.organizationId}/tasks/${task.id}/${crypto.randomUUID()}`, ...parsed.data };
  attachments.set(attachment.id, attachment);
  audit(req, req.organizationId, "attachment.metadata.created", "attachment", attachment.id, null, attachment);
  res.status(201).json({ data: attachment });
});

app.get("/api/v1/tasks/:id/activity", tenantContext, (req, res) => {
  const task = tasks.get(req.params.id);
  if (!task || task.organizationId !== req.organizationId) return error(res, 404, "NOT_FOUND", "Task not found", req);
  res.json(paginated(req, auditEvents.filter((event) => event.entityId === task.id || event.organizationId === req.organizationId).reverse()));
});

app.get("/api/v1/audit", tenantContext, permit("owner", "auditor"), (req, res) =>
  res.json(paginated(req, auditEvents.filter((event) => event.organizationId === req.organizationId).reverse())));

app.post("/api/v1/jobs/notification", tenantContext, (req, res) => {
  const jobKey = req.headers["idempotency-key"];
  if (!jobKey) return error(res, 400, "VALIDATION_ERROR", "Idempotency-Key is required", req);
  const parsed = z.object({ recipientId: z.string().min(1), type: z.enum(["task_assigned", "task_due", "comment_created"]) }).safeParse(req.body);
  if (!parsed.success) return error(res, 400, "VALIDATION_ERROR", "Invalid notification job", req);
  if (processedJobs.has(jobKey)) return res.status(200).json({ data: { status: "already_processed" }, idempotent: true });
  processedJobs.set(jobKey, { status: "queued", organizationId: req.organizationId, payload: parsed.data });
  res.status(202).json({ data: { status: "queued", jobKey } });
});

app.use((_req, res) => error(res, 404, "NOT_FOUND", "Route not found", _req));

if (require.main === module) {
  const port = Number(process.env.PORT || 3001);
  const server = app.listen(port, () => console.log(JSON.stringify({ event: "server_started", port })));
  for (const signal of ["SIGTERM", "SIGINT"]) process.once(signal, () => server.close(() => process.exit(0)));
}

module.exports = { app, tasks, organizations, processedJobs, auditEvents, users };
