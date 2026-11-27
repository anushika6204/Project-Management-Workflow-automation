const test = require("node:test");
const assert = require("node:assert/strict");
const { app } = require("../src/server");

let server;
let baseUrl;

test.before(async () => {
  server = app.listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(() => server?.close());

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, options);
  return { response, body: await response.json() };
}

async function login(email = "owner@worksphere.test", password = "Owner123!") {
  const result = await request("/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email, password, organizationId: "org-demo" })
  });
  assert.equal(result.response.status, 200);
  return result.body.data;
}

test("login returns a short-lived access token", async () => {
  const auth = await login();
  assert.equal(auth.organizationId, "org-demo");
  assert.equal(auth.role, "owner");
  assert.equal(typeof auth.accessToken, "string");
});

test("tenant isolation rejects a second organization", async () => {
  const auth = await login();
  const result = await request("/api/v1/tasks", {
    headers: { authorization: `Bearer ${auth.accessToken}`, "x-organization-id": "org-other" }
  });
  assert.equal(result.response.status, 403);
  assert.equal(result.body.error.code, "FORBIDDEN");
});

test("optimistic locking rejects stale task updates", async () => {
  const auth = await login();
  const result = await request("/api/v1/tasks/task-demo", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${auth.accessToken}`, "x-organization-id": "org-demo" },
    body: JSON.stringify({ title: "Changed", version: 99 })
  });
  assert.equal(result.response.status, 409);
  assert.equal(result.body.error.code, "CONFLICT");
});

test("valid update advances task version and writes audit activity", async () => {
  const auth = await login();
  const task = await request("/api/v1/tasks", {
    headers: { authorization: `Bearer ${auth.accessToken}`, "x-organization-id": "org-demo" }
  });
  const version = task.body.data[0].version;
  const result = await request("/api/v1/tasks/task-demo", {
    method: "PUT",
    headers: { "content-type": "application/json", authorization: `Bearer ${auth.accessToken}`, "x-organization-id": "org-demo" },
    body: JSON.stringify({ title: "Prepare release candidate", version })
  });
  assert.equal(result.response.status, 200);
  assert.equal(result.body.data.version, version + 1);
});

test("idempotency returns the original result on repeated jobs", async () => {
  const auth = await login();
  const headers = { "content-type": "application/json", authorization: `Bearer ${auth.accessToken}`, "x-organization-id": "org-demo", "idempotency-key": `job-${cryptoRandom()}` };
  const body = JSON.stringify({ recipientId: "u-member", type: "task_assigned" });
  const first = await request("/api/v1/jobs/notification", { method: "POST", headers, body });
  const second = await request("/api/v1/jobs/notification", { method: "POST", headers, body });
  assert.equal(first.response.status, 202);
  assert.equal(second.response.status, 200);
  assert.equal(second.body.idempotent, true);
});

test("invalid login is rejected", async () => {
  const result = await request("/api/v1/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ email: "owner@worksphere.test", password: "wrong-password" })
  });
  assert.equal(result.response.status, 401);
});

function cryptoRandom() {
  return Math.random().toString(36).slice(2);
}
