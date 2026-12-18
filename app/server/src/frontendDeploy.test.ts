import { expect, test } from "bun:test";
import { parse } from "yaml";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../../..");
const contents = await Bun.file(resolve(root, ".github/workflows/5. Frontend Deploy.yml")).text();
const workflow = parse(contents);
const steps: { name: string; run: string }[] = workflow.jobs["Frontend-Deploy"].steps;
const publish = steps.find(step => step.name.startsWith("Publish client assets"))!.run;

test("the renderer failure path exits before any mutation of nginx files", () => {
  const check = publish.indexOf("http://127.0.0.1:1084/privacy");
  const rollback = publish.indexOf("exit 1", check);
  const install = publish.indexOf("/etc/nginx/");
  const validate = publish.indexOf("sudo nginx -t");
  expect(check).toBeGreaterThan(0);
  expect(rollback).toBeGreaterThan(check);
  expect(install).toBeGreaterThan(rollback);
  expect(validate).toBeGreaterThan(install);
  expect(publish.indexOf("reload-or-restart nginx.service")).toBeGreaterThan(validate);
  expect(steps.filter(step => step.run.includes("/etc/nginx/"))).toHaveLength(1);
});

test("the same pinned Node runs the frontend and native builds in one shell", async () => {
  const version = (await Bun.file(resolve(root, "app/.nvmrc")).text()).trim();
  expect(version).toMatch(/^\d+\.\d+\.\d+$/);
  const build = steps.find(step => step.run.includes("bun run build"))!.run;
  expect(build).toMatch(/cd Vermilion\/app\s+(?:#[^\n]+\s+)?nvm install\s+export PATH/);
  expect(build).toContain("node-gyp rebuild");
  expect(contents).not.toContain(".nvm/versions/node/");
});

test("deploys start an inactive timer and leave an active timer on schedule", () => {
  expect(publish).toContain("systemctl start vermilion-sitemaps.timer");
  expect(contents).not.toMatch(/systemctl (?:restart|stop|disable) [^\n]*vermilion-sitemaps\.timer/);
});
