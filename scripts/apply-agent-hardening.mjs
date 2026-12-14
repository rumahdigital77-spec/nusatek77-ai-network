import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const directorPath = path.join(root, "api/director.js");
const researchPath = path.join(root, "lib/research-tools.js");

function readRequired(file) {
  if (!fs.existsSync(file)) throw new Error(`File tidak ditemukan: ${path.relative(root, file)}`);
  return fs.readFileSync(file, "utf8");
}
function replaceOnce(source, startMarker, endMarker, replacement, label) {
  const start = source.indexOf(startMarker);
  if (start < 0) {
    if (source.includes(replacement.slice(0, 80))) return { source, changed: false, already: true };
    throw new Error(`Anchor awal tidak ditemukan untuk ${label}; tidak ada file yang ditulis.`);
  }
  const end = source.indexOf(endMarker, start);
  if (end < 0) throw new Error(`Anchor akhir tidak ditemukan untuk ${label}; tidak ada file yang ditulis.`);
  return { source: source.slice(0, start) + replacement + source.slice(end), changed: true, already: false };
}

let research = readRequired(researchPath);
const searchStart = "export async function searchWeb(query) {";
const searchEnd = "\nexport async function readPage";
const searchReplacement = String.raw`export async function searchWeb(query) {
  const encoded = encodeURIComponent(query);
  const failures = [];

  // Provider 1: DuckDuckGo HTML. If blocked or empty, try the independent RSS endpoint below.
  try {
    const response = await fetch(SEARCH_ENDPOINT + "?q=" + encoded, {
      headers: { "User-Agent": "Mozilla/5.0 NUSATEK77Research/0.8", "Accept": "text/html" },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) throw new Error("DuckDuckGo HTTP " + response.status + ".");
    const html = await response.text();
    if (html.length > 1200000) throw new Error("Respons pencarian terlalu besar.");
    const results = [];
    const re = /<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
    let match;
    while ((match = re.exec(html)) && results.length < 5) {
      try {
        const parsed = new URL(decodeEntities(match[1]), SEARCH_ENDPOINT);
        const redirected = parsed.searchParams.get("uddg");
        const href = redirected ? decodeURIComponent(redirected) : parsed.toString();
        const target = await safeUrl(href);
        const title = stripHtml(match[2]).slice(0, 220);
        const next = html.slice(re.lastIndex, re.lastIndex + 1200);
        const snippetMatch = next.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i);
        results.push({ url: target.toString(), title, snippet: snippetMatch ? stripHtml(snippetMatch[1]).slice(0, 500) : "" });
      } catch {}
    }
    if (results.length) return results;
    failures.push("DuckDuckGo tidak mengembalikan hasil yang dapat divalidasi.");
  } catch (error) {
    failures.push(String(error?.message || error).slice(0, 180));
  }

  // Provider 2: Bing RSS. No API key is required; every destination is still checked by safeUrl().
  try {
    const rssUrl = "https://www.bing.com/search?format=rss&q=" + encoded;
    const response = await fetch(rssUrl, {
      headers: { "User-Agent": "Mozilla/5.0 NUSATEK77Research/0.8", "Accept": "application/rss+xml,application/xml,text/xml" },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if (!response.ok) throw new Error("Bing RSS HTTP " + response.status + ".");
    const xml = await response.text();
    if (xml.length > 1200000) throw new Error("Respons Bing RSS terlalu besar.");
    const results = [];
    const itemRe = /<item\b[^>]*>([\s\S]*?)<\/item>/gi;
    let item;
    while ((item = itemRe.exec(xml)) && results.length < 5) {
      const block = item[1];
      const titleRaw = (block.match(/<title>([\s\S]*?)<\/title>/i) || [])[1] || "";
      const linkRaw = (block.match(/<link>([\s\S]*?)<\/link>/i) || [])[1] || "";
      const descRaw = (block.match(/<description>([\s\S]*?)<\/description>/i) || [])[1] || "";
      const href = decodeEntities(linkRaw.replace(/<!\[CDATA\[|\]\]>/g, "").trim());
      try {
        const target = await safeUrl(href);
        const title = stripHtml(decodeEntities(titleRaw.replace(/<!\[CDATA\[|\]\]>/g, ""))).slice(0, 220);
        const snippet = stripHtml(decodeEntities(descRaw.replace(/<!\[CDATA\[|\]\]>/g, ""))).slice(0, 500);
        if (title && target) results.push({ url: target.toString(), title, snippet });
      } catch {}
    }
    if (results.length) return results;
    failures.push("Bing RSS tidak mengembalikan hasil yang dapat divalidasi.");
  } catch (error) {
    failures.push(String(error?.message || error).slice(0, 180));
  }

  throw new Error("Semua mesin pencari gratis gagal: " + failures.join(" | "));
}`;
const patchedResearch = replaceOnce(research, searchStart, searchEnd, searchReplacement, "fallback riset DuckDuckGo/Bing");
research = patchedResearch.source;

let director = readRequired(directorPath);
const testStart = '      const valid=tests.length===13 && items.every(x=>{const t=bySlug.get(x.agent_slug);return t&&t.scenario&&t.input&&t.actions&&t.expected&&t.observed&&t.verdict==="passed";});';
const testEnd = "    } catch(error) {";
const testReplacement = `      const structurallyComplete=tests.length===13 && items.every(x=>{const t=bySlug.get(x.agent_slug);return t&&t.scenario&&t.input&&t.actions&&t.expected&&t.observed&&t.verdict==="passed";});
      // The model authored these expected/observed fields itself. They are a review simulation,
      // not an independent execution log, CI result, device test, or external system action.
      scenarioTest={status:structurallyComplete?"model_simulated_not_executed":"failed",agents:tests,executionEvidence:null};
      blockers.push("Uji skenario yang ditulis AI Auditor hanya simulasi penalaran model; bukan eksekusi independen. Wajib ada log CI, test-run ID, artefak, atau hasil sistem aktual sebelum audit dapat PASSED.");\n`;
const patchedDirector = replaceOnce(director, testStart, testEnd, testReplacement, "larangan menganggap uji buatan model sebagai eksekusi nyata");
director = patchedDirector.source;

if (patchedResearch.changed) fs.writeFileSync(researchPath, research);
if (patchedDirector.changed) fs.writeFileSync(directorPath, director);

console.log(JSON.stringify({
  ok: true,
  changes: {
    researchFallback: patchedResearch.changed ? "applied" : "already_applied",
    auditorExecutionGate: patchedDirector.changed ? "applied" : "already_applied"
  },
  next: "Jalankan npm test; lalu git diff untuk memeriksa perubahan sebelum commit."
}, null, 2));
