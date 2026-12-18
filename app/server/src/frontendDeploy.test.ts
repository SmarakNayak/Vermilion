import { expect, test } from "bun:test";
import { parse } from "yaml";
import { mkdtemp, readdir, readlink, rm, symlink } from "node:fs/promises";
import { tmpdir } from "node:os";
import { resolve } from "node:path";

const root = resolve(import.meta.dir, "../../..");
const contents = await Bun.file(resolve(root, ".github/workflows/5. Frontend Deploy.yml")).text();
const workflow = parse(contents);
const steps: { name: string; run: string }[] = workflow.jobs["Frontend-Deploy"].steps;
const publish = steps.find(step => step.name.startsWith("Publish client assets"))!.run;

// Run the workflow's switch in a temporary home. Only local file operations
// run for real. Log service calls so a failed check cannot silently reload nginx.
const script = publish.slice(publish.indexOf("set -e"), publish.lastIndexOf("'"))
  .replaceAll("/var/www/vermilion", '"$HOME/www"')
  .replaceAll("/etc/nginx", '"$HOME/nginx"')
  .replace("${{ github.sha }}", "fixture");

for (const stage of ["renderer", "validation", "reload", "success"]) {
  test(`first install and upgrade with ${stage === "success" ? "successful activation" : stage + " failure"}`, async () => {
    for (const upgrade of [false, true]) {
      const home = await mkdtemp(resolve(tmpdir(), "vermilion-deploy-"));
      try {
        const nginx = resolve(home, "nginx");
        const main = resolve(nginx, "nginx.conf");
        const site = resolve(nginx, "conf.d/server.conf");
        const link = resolve(nginx, "sites-enabled/default");
        const current = resolve(home, "www/current-ssr");
        await Bun.write(main, "old main");
        await Bun.write(resolve(home, "Vermilion/nginx/nginx.conf"), "new main");
        await Bun.write(resolve(home, "Vermilion/nginx/server.conf"), "new site");
        if (upgrade) {
          await Bun.write(site, "old site");
          await Bun.write(resolve(home, "www/releases/old/server.ts"), "");
          await symlink("releases/old", current);
        }
        const result = Bun.spawnSync(["bash", "-ec", `
          mkdir -p "$HOME"/{www,nginx/conf.d,nginx/sites-enabled,Vermilion/app/client/{build,node_modules}}
          touch "$HOME"/Vermilion/app/client/{server.ts,package.json}
          ln -s ../sites-available/default "$HOME/nginx/sites-enabled/default"
          curl() {
            echo "health check with $(cat "$HOME/nginx/nginx.conf")"
            test "$STAGE" != renderer
          }
          sudo() {
            case "$1" in
              nginx) echo validate; test "$STAGE" != validation ;;
              systemctl) echo "$2"; test "$2" != reload-or-restart || test "$STAGE" != reload ;;
              cp|install|ln|mkdir|mktemp|mv|rm|rmdir|test|unlink) command "$@" ;;
              *) return 1 ;;
            esac
          }
          ${script}
        `], { cwd: home, stderr: "pipe", env: { HOME: home, PATH: process.env.PATH, STAGE: stage } });
        const calls = result.stdout.toString();
        expect(result.stderr.toString()).toBe("");
        expect(calls).toContain("health check with old main");
        expect(calls.includes("validate")).toBe(stage !== "renderer");
        expect(calls.includes("reload-or-restart")).toBe(stage === "success" || stage === "reload");
        expect((await readdir(nginx)).filter(name => name.startsWith(".vermilion."))).toEqual([]);
        if (stage === "success") {
          expect(result.exitCode).toBe(0);
          expect(await Bun.file(main).text()).toBe("new main");
          expect(await Bun.file(site).text()).toBe("new site");
          expect(await readdir(resolve(nginx, "sites-enabled"))).toEqual([]);
          expect(await readlink(current)).toEndWith("-fixture");
        } else {
          expect(result.exitCode).not.toBe(0);
          expect(await Bun.file(main).text()).toBe("old main");
          expect(await readlink(link)).toBe("../sites-available/default");
          if (upgrade) {
            expect(await Bun.file(site).text()).toBe("old site");
            expect(await readlink(current)).toBe(resolve(home, "www/releases/old"));
          } else {
            expect(await Bun.file(site).exists()).toBe(false);
            expect(await readdir(resolve(home, "www"))).not.toContain("current-ssr");
          }
        }
      } finally {
        await rm(home, { recursive: true, force: true });
      }
    }
  });
}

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
