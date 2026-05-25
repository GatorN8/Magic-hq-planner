function clean(s='') { return String(s).replace(/<[^>]*>/g,' ').replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/\s+/g,' ').trim(); }
function absUrl(base, value) { try { return value ? new URL(value, base).toString() : ''; } catch { return value || ''; } }
function meta(html, name) {
  const esc = name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
  const re = new RegExp(`<meta[^>]+(?:property|name)=["']${esc}["'][^>]+content=["']([^"']+)["'][^>]*>|<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']${esc}["'][^>]*>`, 'i');
  const m = html.match(re); return clean(m?.[1] || m?.[2] || '');
}
function titleTag(html) { const m = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i); return clean(m?.[1] || ''); }
function domainShop(host) {
  host = host.replace(/^www\./,'').toLowerCase();
  if (host.includes('penguinmagic')) return 'Penguin Magic';
  if (host.includes('alakazam')) return 'Alakazam Magic';
  if (host.includes('vanishinginc')) return 'Vanishing Inc.';
  if (host.includes('theory11')) return 'Theory11';
  if (host.includes('ellusionist')) return 'Ellusionist';
  if (host.includes('murphysmagic')) return "Murphy's Magic";
  if (host.includes('tccmagic')) return 'TCC Magic';
  if (host.includes('tangomagic')) return 'Tango Magic';
  return host;
}
function guessNameFromUrl(u) {
  try {
    const url = new URL(u);
    const part = decodeURIComponent(url.pathname.split('/').filter(Boolean).pop() || url.hostname);
    return clean(part.replace(/[-_]+/g,' ').replace(/\b(product|products|item|html|php)\b/ig,'')).replace(/\s+/g,' ').trim();
  } catch { return ''; }
}
function guessCategory(text) {
  const t = text.toLowerCase();
  if (/(coin|half dollar|quarter|scotch|shell|flipper|okito|hopping)/.test(t)) return 'Coin Magic';
  if (/(card|deck|packet|aces|bicycle|brainwave|monte)/.test(t)) return 'Card Magic';
  if (/(mental|prediction|mind|psychic|book test)/.test(t)) return 'Mentalism';
  if (/(fire|flash|burn|flame)/.test(t)) return 'Fire / Visual';
  if (/(sponge|silk|rope|ring|kids|comedy)/.test(t)) return 'Kids / Family';
  if (/(download|lecture|dvd|course|live)/.test(t)) return 'Learning Resource';
  return 'General Magic';
}
function creatorFromTitle(title) {
  const m = title.match(/\bby\s+([^|–—-]+)/i);
  return clean(m?.[1] || '');
}
function parseJsonLd(html) {
  const blocks = [...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi)].map(m=>m[1]);
  for (const raw of blocks) {
    try {
      const data = JSON.parse(raw.trim());
      const items = Array.isArray(data) ? data : [data, ...(data['@graph'] || [])];
      for (const item of items) {
        if (!item || typeof item !== 'object') continue;
        const type = String(item['@type'] || '').toLowerCase();
        if (type.includes('product') || item.offers || item.name) {
          const offers = Array.isArray(item.offers) ? item.offers[0] : item.offers || {};
          return {
            name: clean(item.name || ''),
            description: clean(item.description || ''),
            image: Array.isArray(item.image) ? item.image[0] : (item.image || ''),
            price: clean(offers.price || offers.lowPrice || offers.highPrice || ''),
            currency: clean(offers.priceCurrency || '')
          };
        }
      }
    } catch {}
  }
  return {};
}
function detectPrice(html) {
  const candidates = [
    meta(html,'product:price:amount'), meta(html,'og:price:amount'), meta(html,'twitter:data1')
  ].filter(Boolean);
  if (candidates[0]) return candidates[0].replace(/[^0-9.]/g,'');
  const text = clean(html).slice(0, 200000);
  const m = text.match(/(?:\$|USD\s*)\s*([0-9]{1,4}(?:,[0-9]{3})*(?:\.[0-9]{2})?)/i);
  return m ? m[1].replace(/,/g,'') : '';
}
module.exports = async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin','*');
  res.setHeader('Access-Control-Allow-Methods','GET,OPTIONS');
  if (req.method === 'OPTIONS') return res.status(204).end();
  const input = req.query.url;
  if (!input) return res.status(400).json({ ok:false, error:'Missing url' });
  let url;
  try { url = new URL(input.startsWith('http') ? input : `https://${input}`); } catch { return res.status(400).json({ ok:false, error:'Invalid url' }); }
  const fallback = { ok:true, partial:true, source:'guess', productLink:url.toString(), shop:domainShop(url.hostname), name:guessNameFromUrl(url.toString()), creator:'', price:'', image:'', description:'', category:guessCategory(url.toString()), notes:'Autofill guessed from the link. Add missing details manually.' };
  try {
    const response = await fetch(url.toString(), { headers:{ 'user-agent':'Mozilla/5.0 MagicHQProductFetcher/1.0', 'accept':'text/html,application/xhtml+xml' }, redirect:'follow' });
    const html = await response.text();
    const ld = parseJsonLd(html);
    let title = ld.name || meta(html,'og:title') || titleTag(html) || fallback.name;
    title = title.replace(/\s*[|–—-]\s*(Penguin Magic|Alakazam.*|Vanishing Inc.*|Theory11|Ellusionist|Murphy.*)$/i,'').trim();
    const description = ld.description || meta(html,'og:description') || meta(html,'description') || '';
    const image = absUrl(url.toString(), ld.image || meta(html,'og:image') || '');
    const price = ld.price || detectPrice(html);
    const creator = creatorFromTitle(title) || creatorFromTitle(description);
    return res.status(200).json({ ok:true, partial:false, source:'html', productLink:url.toString(), shop:domainShop(url.hostname), name:title || fallback.name, creator, price, image, description, category:guessCategory(`${title} ${description} ${url}`), notes:description ? description.slice(0, 500) : '' });
  } catch (err) {
    return res.status(200).json({ ...fallback, error:String(err.message || err) });
  }
}
