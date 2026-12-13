// Checks the watched accounts once and sends an ntfy alert per new repost.
//
//   WATCH_USERS=name1,name2 NTFY_TOPIC=... node scripts/watch.mjs
//
// Seen ids are kept in watch-state.json. The first check of an account only
// records what is there. A .tiktok-session.json in the working folder is used
// automatically when present.
import { createHmac } from "node:crypto";
import { registerHooks } from "node:module";
import { readFile, writeFile } from "node:fs/promises";
import { newReposts, rememberIds } from "./watch-new.mjs";

// The scraper is app TypeScript that imports through the "@/" alias.
const src = new URL("../src/", import.meta.url);
registerHooks({
  resolve(specifier, context, nextResolve) {
    return specifier.startsWith("@/")
      ? nextResolve(new URL(`${specifier.slice(2)}.ts`, src).href, context)
      : nextResolve(specifier, context);
  },
});
const { scrapeReposts } = await import("../src/lib/tiktok.ts");

const STATE_PATH = "watch-state.json";
const MAX_ALERTS = 5;

const users = (process.env.WATCH_USERS ?? "")
  .split(",")
  .map((name) => name.trim().replace(/^@/, "").toLowerCase())
  .filter(Boolean);
const topic = process.env.NTFY_TOPIC?.trim();
if (!users.length || !topic) {
  console.error("Set WATCH_USERS and NTFY_TOPIC.");
  process.exit(1);
}

async function notify(message) {
  const res = await fetch(process.env.NTFY_SERVER?.trim() || "https://ntfy.sh", {
    method: "POST",
    body: JSON.stringify({ topic, ...message }),
  });
  if (!res.ok) throw new Error(`ntfy returned ${res.status}`);
}

let state = {};
try {
  state = JSON.parse(await readFile(STATE_PATH, "utf8"));
} catch (err) {
  if (err.code !== "ENOENT") throw err;
}

let failed = false;
// Logs and the saved state must not say who is watched: both can be seen by
// others when the repository is public. Never print a handle.
for (const [index, user] of users.entries()) {
  const label = `account ${index + 1}`;
  const key = createHmac("sha256", topic).update(user).digest("hex");
  try {
    const result = await scrapeReposts(user, { maxItems: 30, maxScrolls: 2 });
    const { reposts } = result;
    if (!reposts.length) {
      const flags = [
        "captchaSuspected",
        "rateLimited",
        "tabError",
        "audienceRestricted",
        "blockedByAuthor",
        "privateWebBlocked",
      ].filter((flag) => result[flag]);
      throw new Error(`no reposts returned (${flags.join(", ") || "no reason given"})`);
    }

    const seen = state[key];
    if (seen) {
      const fresh = newReposts(reposts, seen);
      // Oldest first, so the newest alert ends up on top of the phone.
      for (const repost of fresh.slice(0, MAX_ALERTS).reverse()) {
        const author = repost.author.uniqueId;
        await notify({
          title: `@${user} reposted @${author}`,
          message: repost.desc || "(no caption)",
          click: `https://www.tiktok.com/@${author}/video/${repost.id}`,
        });
      }
      if (fresh.length > MAX_ALERTS) {
        await notify({
          title: `@${user} reposted ${fresh.length - MAX_ALERTS} more`,
          message: "Open the profile to see the rest.",
          click: `https://www.tiktok.com/@${user}`,
        });
      }
      console.log(`${label}: ${fresh.length} new`);
    } else {
      console.log(`${label}: first check, recorded ${reposts.length}`);
    }
    state[key] = rememberIds(reposts, seen ?? []);
  } catch (err) {
    failed = true;
    console.error(`${label}: ${err.message.replaceAll(user, "***")}`);
  }
}

await writeFile(STATE_PATH, `${JSON.stringify(state)}\n`, "utf8");
// The scraper keeps its browser open for reuse, so exit explicitly. A failed
// run exits non-zero, which makes GitHub email the repository owner.
process.exit(failed ? 1 : 0);
