import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const SEARCH_ENDPOINT = "https://html.duckduckgo.com/html/";
const TIMEOUT_MS = 4500;
const MAX_PAGE_BYTES = 900000;

function decodeEntities(value) {
  return String(value || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCharCode(parseInt(n, 16)));
}
function isPublicIp(ip) {
  if (isIP(ip) === 4) {
    const p = ip.split(".").map(Number);
    return !(p[0] === 0 || p[0] === 10 || p[0] === 127 || p[0] >= 224 ||
      (p[0] === 169 && p[1] === 254) || (p[0] === 172 && p[1] >= 16 && p[1] <= 31) ||
      (p[0] === 192 && p[1] === 168) || (p[0] === 100 && p[1] >= 64 && p[1] <= 127));
  }
  if (isIP(ip) === 6) {
    const x = ip.toLowerCase();
    return x === "::1" ? false : !(x === "::" || x.startsWith("fc") || x.startsWith("fd") || x.startsWith("fe8") || x.startsWith("fe9") || x.startsWith("fea") || x.startsWith("feb") || x.startsWith("::ffff:"));
  }
  return false;
}
async function safeUrl(input) {
  let url;
  try { url = new URL(input); } catch { throw new Error("URL sumber tidak valid."); }
  if (url.protocol !== "https:" || url.username || url.password) throw new Error("Hanya URL HTTPS publik yang diizinkan.");
  const host = url.hostname.toLowerCase();
  if (host === "localhost" || host.endsWith(".localhost") || host.endsWith(".local") || host.endsWith(".internal")) throw new Error("Host internal diblokir.");
  const literal = isIP(host);
  const addresses = literal ? [{ address: host }] : await lookup(host, { all: true, verbatim: true });
  if (!addresses.length || addresses.some(x => !isPublicIp(x.address))) throw new Error("Alamat IP privat atau nonpublik diblokir.");
  return url;
}
async function fetchPublic(url, accept) {
  let current = url;
  for (let hop = 0; hop <= 3; hop++) {
    await safeUrl(current);
    const response = await fetch(current, {
      redirect: "manual",
      headers: { "User-Agent": "NUSATEK77-ResearchBot/0.7 (+https://nusatek77.vercel.app)", "Accept": accept },
      signal: AbortSignal.timeout(TIMEOUT_MS)
    });
    if ([301,302,303,307,308].includes(response.status)) {
      const location = response.headers.get("location");
      if (!location || hop === 3) throw new Error("Redirect sumber terlalu banyak atau tidak valid.");
      current = new URL(location, current).toString();
      continue;
    }
    if (!response.ok) throw new Error("Sumber merespons HTTP " + response.status + ".");
    const type = (response.headers.get("content-type") || "").toLowerCase();
    if (!type.includes("text/html") && !type.includes("application/xhtml+xml")) throw new Error("Sumber bukan halaman HTML.");
    const declared = Number(response.headers.get("content-length") || 0);
    if (declared > MAX_PAGE_BYTES) throw new Error("Halaman melebihi batas pembacaan 900 KB.");
    const html = await response.text();
    if (html.length > MAX_PAGE_BYTES) throw new Error("Halaman melebihi batas pembacaan 900 KB.");
    return { html, url: current };
  }
  throw new Error("Tidak dapat membaca halaman sumber.");
}
function stripHtml(html) {
  return decodeEntities(String(html || "").replace(/<!--[\\s\\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|nav|footer|header)[^>]*>[\\s\\S]*?<\\/\\1>/gi, " ")
    .replace(/<br\\s*\\/?\s*>|<\\/(p|div|li|h[1-6]|article|section)>/gi, "\\n")
    .replace(/<[^>]+>/g, " ").replace(/[\\t\\r ]+/g, " ")
    .replace(/\\n\\s+/g, "\\n").trim()).slice(0, 12000);
}
function meta(html, patterns) {
  for (const pattern of patterns) {
    const m = html.match(pattern);
    if (m && m[1]) return decodeEntities(m[1]).trim().slice(0, 160);
  }
  return "";
}
function publishedDate(html) {
  const raw = meta(html, [
    /<meta[^>]+(?:property|name)=["']article:published_time["'][^>]+content=["']([^"']+)/i,
    /<meta[^>]+(?:name|property)=["']datePublished["'][^>]+content=["']([^"']+)/i,
    /<time[^>]+datetime=["']([^"']+)/i
  ]);
  if (!raw) return null;
  const date = new Date(raw);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}
export async function searchWeb(query) {
  const url = SEARCH_ENDPOINT + "?q=" + encodeURIComponent(query);
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 NUSATEK77Research/0.7", "Accept": "text/html" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error("Mesin pencari merespons HTTP " + response.status + ".");
  const html = await response.text();
  const results = [];
  const re = /<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\\s\\S]*?)<\\/a>/gi;
  let match;
  while ((match = re.exec(html)) && results.length < 5) {
    let href = decodeEntities(match[1]);
    try {
      const parsed = new URL(href, SEARCH_ENDPOINT);
      const redirected = parsed.searchParams.get("uddg");
      href = redirected ? decodeURIComponent(redirected) : parsed.toString();
      const target = await safeUrl(href);
      const title = stripHtml(match[2]).slice(0, 220);
      const next = html.slice(re.lastIndex, re.lastIndex + 1200);
      const snippetMatch = next.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\\s\\S]*?)<\\/[^>]+>/i);
      results.push({ url: target.toString(), title, snippet: snippetMatch ? stripHtml(snippetMatch[1]).slice(0, 500) : "" });
    } catch {}
  }
  return results;
}
export async function readPage(input) {
  const fetched = await fetchPublic(input, "text/html,application/xhtml+xml");
  const html = fetched.html;
  const title = meta(html, [/<title[^>]*>([\\s\\S]*?)<\\/title>/i, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i]) || "Tanpa judul";
  const publisher = meta(html, [
    /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i,
    /<meta[^>]+name=["']publisher["'][^>]+content=["']([^"']+)/i
  ]) || new URL(fetched.url).hostname;
  const summary = meta(html, [/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)/i]);
  return { url: fetched.url, title: stripHtml(title).slice(0, 220), publisher, publishedAt: publishedDate(html), summary, text: stripHtml(html) };
}
export async function runResearchPilot(topic) {
  const seed = String(topic || "riset umum NUSATEK 77").replace(/\\s+/g, " ").slice(0, 260);
  const queries = [
    seed + " official report primary source",
    seed + " Indonesia market data 2025 2026",
    seed + " independent analysis risks competitors"
  ];
  const found = [];
  const failures = [];
  for (const query of queries) {
    try { found.push(...(await searchWeb(query)).map(x => ({ ...x, query }))); }
    catch (error) { failures.push("Search: " + String(error.message || error).slice(0, 160)); }
  }
  const unique = [...new Map(found.map(x => [x.url, x])).values()].slice(0, 5);
  const pages = [];
  for (const item of unique) {
    try { pages.push(await readPage(item.url)); }
    catch (error) { failures.push(item.url + ": " + String(error.message || error).slice(0, 140)); }
  }
  return {
    mode: "researcher_pilot",
    queryCount: queries.length,
    searchResultCount: unique.length,
    pagesRead: pages.length,
    datedSources: pages.filter(x => x.publishedAt).length,
    coverage: queries.length >= 20 && pages.filter(x => x.publishedAt).length >= 10 ? "target_met" : "pilot_partial",
    queries, sources: pages, failures
  };
}
