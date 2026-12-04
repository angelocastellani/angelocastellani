// Rewrites the README's "lately" lines from public feeds: Angelo's latest posts on the Vibiz blog, plus his newest
// YouTube video when it is recent. Only the text between the lately markers changes.
// usage: node scripts/lately.mjs README.md
import fs from 'node:fs';

const file = process.argv[2] || 'README.md';
const AUTHOR = 'Angelo Castellani', POSTS = 3, VIDEO_DAYS = 120;
const BLOG = 'https://www.vibiz.ai/blog/rss.xml';
const YOUTUBE = 'https://www.youtube.com/feeds/videos.xml?channel_id=UCUhnM-TuiNDiG_L0-JoA3hg';

const get = async url => {
  const r = await fetch(url, { headers: { 'User-Agent': 'angelocastellani-readme' } });
  if (!r.ok) throw new Error(`${url} answered ${r.status}`);
  return r.text();
};
const tag = (xml, name) => {
  const m = xml.match(new RegExp(`<${name}[^>]*>(?:<!\\[CDATA\\[)?([\\s\\S]*?)(?:\\]\\]>)?</${name}>`));
  return m ? m[1].trim() : '';
};
const unescape = s => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;|&#39;/g, "'");
const md = s => unescape(s).toLowerCase().replace(/([\[\]\\*_`])/g, '\\$1');   // the README speaks lowercase
const day = d => new Date(d).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' }).toLowerCase();

const lines = [];
const items = [];

try {   // the blog: only what Angelo wrote
  const rss = await get(BLOG);
  for (const it of rss.match(/<item>[\s\S]*?<\/item>/g) || []){
    if (!tag(it, 'author').includes(AUTHOR)) continue;
    items.push({ kind: '✍️', title: tag(it, 'title'), url: tag(it, 'link'), date: new Date(tag(it, 'pubDate')) });
  }
} catch (e) { console.error('blog:', e.message); }

try {   // youtube: the newest video, if it is recent
  const feed = await get(YOUTUBE);
  const e = (feed.match(/<entry>[\s\S]*?<\/entry>/) || [])[0];
  if (e){
    const date = new Date(tag(e, 'published')), url = (e.match(/<link rel="alternate" href="([^"]+)"/) || [])[1];
    if (url && Date.now() - date < VIDEO_DAYS * 864e5) items.push({ kind: '🎥', title: tag(e, 'title').replace(/\s#\S+/g, ''), url, date });
  }
} catch (e) { console.error('youtube:', e.message); }

items.sort((a, b) => b.date - a.date);
const blog = items.filter(i => i.kind === '✍️').slice(0, POSTS), video = items.filter(i => i.kind === '🎥');
for (const i of [...video, ...blog].sort((a, b) => b.date - a.date)) lines.push(`- ${i.kind} [${md(i.title)}](${i.url}) · ${day(i.date)}`);

if (!lines.length){ console.log('no feed answered; README left as it is'); process.exit(0); }
const readme = fs.readFileSync(file, 'utf8');
const re = /(<!-- lately:start -->)[\s\S]*?(<!-- lately:end -->)/;
if (!re.test(readme)) throw new Error('lately markers are missing from ' + file);
const next = readme.replace(re, `$1\n${lines.join('\n')}\n$2`);
if (next === readme) console.log('lately: unchanged');
else { fs.writeFileSync(file, next); console.log('lately: updated\n' + lines.join('\n')); }
