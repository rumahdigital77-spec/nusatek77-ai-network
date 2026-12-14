import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

const SEARCH_ENDPOINT = "https://html.duckduckgo.com/html/";
const TIMEOUT_MS = 4500;
const MAX_PAGE_BYTES = 900000;

function decodeEntities(value) {
  return String(value || "").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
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
  return decodeEntities(String(html || "").replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<(script|style|noscript|svg|nav|footer|header)[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<br\s*\/?\s*>|<\/(p|div|li|h[1-6]|article|section)>/gi, "\n")
    .replace(/<[^>]+>/g, " ").replace(/[\t\r ]+/g, " ")
    .replace(/\n\s+/g, "\n").trim()).slice(0, 12000);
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
async function searchWebPrimary(query) {
  const url = SEARCH_ENDPOINT + "?q=" + encodeURIComponent(query);
  const response = await fetch(url, { headers: { "User-Agent": "Mozilla/5.0 NUSATEK77Research/0.7", "Accept": "text/html" }, signal: AbortSignal.timeout(TIMEOUT_MS) });
  if (!response.ok) throw new Error("Mesin pencari merespons HTTP " + response.status + ".");
  const html = await response.text();
  const results = [];
  const re = /<a[^>]+class=["'][^"']*result__a[^"']*["'][^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi;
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
      const snippetMatch = next.match(/class=["'][^"']*result__snippet[^"']*["'][^>]*>([\s\S]*?)<\/[^>]+>/i);
      results.push({ url: target.toString(), title, snippet: snippetMatch ? stripHtml(snippetMatch[1]).slice(0, 500) : "" });
    } catch {}
  }
  return results;
}

export async function searchWeb(query) {
  try {
    const primary = await searchWebPrimary(query);
    if (primary.length) return primary;
  } catch (error) {
    console.warn("[NUSATEK Research] DuckDuckGo fallback:", String(error?.message || error).slice(0,160));
  }
  // Independent free fallback: Bing RSS. All result URLs still pass the SSRF-safe URL validator.
  const response = await fetch("https://www.bing.com/search?format=rss&q=" + encodeURIComponent(query), {
    headers: { "User-Agent": "Mozilla/5.0 NUSATEK77Research/0.8", "Accept": "application/rss+xml,application/xml,text/xml" },
    signal: AbortSignal.timeout(TIMEOUT_MS)
  });
  if (!response.ok) throw new Error("DuckDuckGo dan Bing gagal; Bing RSS HTTP " + response.status + ".");
  const xml = await response.text();
  if (xml.length > 1200000) throw new Error("Respons Bing RSS terlalu besar.");
  const items = xml.match(new RegExp("<item\\\\b[^>]*>[\\\\s\\\\S]*?<\\\\/item>", "gi")) || [];
  const results = [];
  for (const item of items.slice(0,5)) {
    const field = name => (item.match(new RegExp("<" + name + "[^>]*>([\\\\s\\\\S]*?)</" + name + ">", "i")) || [])[1] || "";
    const clean = value => decodeEntities(String(value || "").replace(new RegExp("<!\\\\[CDATA\\\\[|\\\\]\\\\]>", "g"), "").trim());
    try {
      const target = await safeUrl(clean(field("link")));
      const title = stripHtml(clean(field("title"))).slice(0,220);
      const snippet = stripHtml(clean(field("description"))).slice(0,500);
      if (title) results.push({ url: target.toString(), title, snippet });
    } catch {}
  }
  if (!results.length) throw new Error("DuckDuckGo dan Bing tidak mengembalikan sumber HTTPS publik yang valid.");
  return results;
}

export async function readPage(input) {
  const fetched = await fetchPublic(input, "text/html,application/xhtml+xml");
  const html = fetched.html;
  const title = meta(html, [/<title[^>]*>([\s\S]*?)<\/title>/i, /<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i]) || "Tanpa judul";
  const publisher = meta(html, [
    /<meta[^>]+property=["']og:site_name["'][^>]+content=["']([^"']+)/i,
    /<meta[^>]+name=["']publisher["'][^>]+content=["']([^"']+)/i
  ]) || new URL(fetched.url).hostname;
  const summary = meta(html, [/<meta[^>]+name=["']description["'][^>]+content=["']([^"']+)/i, /<meta[^>]+property=["']og:description["'][^>]+content=["']([^"']+)/i]);
  const languageRaw = meta(html, [/<html[^>]*\blang=["']([^"']+)/i, /<meta[^>]+http-equiv=["']content-language["'][^>]+content=["']([^"']+)/i, /<meta[^>]+property=["']og:locale["'][^>]+content=["']([^"']+)/i]).toLowerCase();
  const language = languageRaw.startsWith("id") ? "id" : languageRaw.startsWith("en") ? "en" : "unknown";
  return { url: fetched.url, title: stripHtml(title).slice(0, 220), publisher, publishedAt: publishedDate(html), language, summary, text: stripHtml(html) };
}
export async function runResearchPilot(topic) {
  const seed = String(topic || "riset umum NUSATEK 77").replace(/\s+/g, " ").slice(0, 220);
  const angles = [
    ["id", "sumber resmi Indonesia regulasi pedoman data statistik"],
    ["en", "official primary research report standards"],
    ["id", "data pasar Indonesia tren terbaru laporan industri"],
    ["en", "independent market analysis risks competitors"],
    ["id", "studi kasus praktik terbaik Indonesia"],
    ["en", "peer reviewed research evidence review"],
    ["id", "kebijakan pemerintah kementerian publikasi"],
    ["en", "industry benchmark operational metrics"],
    ["id", "tantangan risiko kelemahan kritik"],
    ["en", "implementation framework checklist case study"],
    ["id", "teknologi proses biaya produktivitas"],
    ["en", "security privacy compliance governance"],
    ["id", "peluang usaha perilaku pelanggan"],
    ["en", "customer adoption business model evidence"],
    ["id", "standar kompetensi SOP pengukuran kinerja"],
    ["en", "audit quality assurance test methodology"],
    ["id", "perbandingan alternatif solusi dan biaya"],
    ["en", "systematic review limitations counter evidence"],
    ["id", "laporan tahunan statistik resmi terbaru"],
    ["en", "lessons learned failure modes future outlook"]
  ];
  const queries = angles.map(([language, angle], index) =>
    (language === "id" ? seed + " " + angle : seed + " " + angle) + (index % 2 ? " 2025 2026" : "")
  );
  const found = [], failures = [];
  let successfulQueries = 0;
  const pool = async (items, limit, worker) => {
    const output = new Array(items.length);
    let cursor = 0;
    const runners = Array.from({length: Math.min(limit, items.length)}, async () => {
      while (true) {
        const index = cursor++;
        if (index >= items.length) return;
        try { output[index] = await worker(items[index], index); }
        catch (error) { output[index] = { error: String(error?.message || error).slice(0, 180) }; }
      }
    });
    await Promise.all(runners);
    return output;
  };
  const searchResults = await pool(queries, 5, async (query) => searchWeb(query));
  for (let i=0;i<searchResults.length;i++) {
    const result=searchResults[i];
    if (Array.isArray(result) && result.length) {
      successfulQueries++;
      found.push(...result.map(item=>({...item,query:queries[i],queryLanguage:angles[i][0]})));
    } else if (result?.error) failures.push("Query "+(i+1)+": "+result.error);
  }
  const unique = [...new Map(found.map(x => [x.url, x])).values()].slice(0, 15);
  const pageResults = await pool(unique, 5, async item => readPage(item.url));
  const pages = [];
  for (let i=0;i<pageResults.length;i++) {
    const page=pageResults[i];
    if (page && !page.error) pages.push({...page, query:unique[i].query, queryLanguage:unique[i].queryLanguage});
    else if (page?.error) failures.push(unique[i].url+": "+page.error);
  }
  const finalSources = [...new Map(pages.map(x=>[x.url,x])).values()].slice(0,10);
  const domains = [...new Set(finalSources.map(x=>{try{return new URL(x.url).hostname.replace(/^www\./,"")}catch{return ""}}).filter(Boolean))];
  const datedSources = finalSources.filter(x=>x.publishedAt).length;
  const sourceLanguageCounts = { indonesian: finalSources.filter(x=>x.language==="id").length, english: finalSources.filter(x=>x.language==="en").length };
  return {
    mode: "researcher_evidence_v2",
    queryCount: queries.length,
    successfulQueries,
    searchResultCount: unique.length,
    pagesRead: pages.length,
    sourceCount: finalSources.length,
    uniqueDomains: domains.length,
    datedSources,
    queryPlan: { indonesian: 10, english: 10 },
    sourceLanguageCounts,
    coverage: successfulQueries >= 10 && finalSources.length >= 10 && datedSources >= 5 && domains.length >= 5 && sourceLanguageCounts.indonesian >= 3 && sourceLanguageCounts.english >= 3 ? "target_met" : "partial_or_blocked",
    queries,
    sources: finalSources,
    failures: failures.slice(0,30)
  };
}
