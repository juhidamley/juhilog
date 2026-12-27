import { useEffect, useMemo, useState } from "react";
import { Icon, Posed } from "../art/Sprite";
import { ANI } from "../art/bunnies";
import { go, href, openMedia } from "../lib/route";
import { blip } from "../lib/sound";
import { Bar, Cover, Hearts, Pick, Says, useToast, useTry, Window } from "../ui";
import { ask, LISTS, out, read, refresh, stale, total, useAni, useAsk, type Activity, type Bell, type Item, type Kind, type List, type Media, type Reply } from "./api";
import { ago, Card, Face, facts, Grid, heartsOf, listName, Loading, nice, pic, PlusOne, Prose, Row, Trouble, unit, until } from "./parts";
import { yearOf } from "./pick";

type Page<T> = { Page: { pageInfo: { hasNextPage: boolean } } & T };
const behind = (i: Item) => { const o = out(i.media); return o && i.media.type === "ANIME" ? Math.max(0, o - i.progress) : 0; };

function Going({ item }: { item: Item }) {
  const m = item.media, end = total(m), late = behind(item);
  return <li><button className="plain" onClick={() => openMedia(m.id)} aria-label={`Open ${m.title.userPreferred}`}><Cover game={pic(m)} /></button><div><button className="plain name" onClick={() => openMedia(m.id)}>{m.title.userPreferred}</button>
    <p className="quiet">{m.type === "ANIME" ? "Episode" : "Chapter"} {item.progress}{end ? ` of ${end}` : ""}{late > 0 && m.nextAiringEpisode ? `, ${late} behind` : ""}</p>{m.nextAiringEpisode && <p className="quiet">Episode {m.nextAiringEpisode.episode} {until(m.nextAiringEpisode.airingAt)}</p>}
    {end ? <Bar value={Math.round((item.progress / end) * 100)} label="Progress" /> : null}<div className="row"><PlusOne item={item} /></div></div></li>;
}
export function Home() {
  const { items, me, busy, error, at } = useAni(), [kind, setKind] = useState<Kind>("ANIME");
  if (!me) return error ? <Window title="anilog"><Trouble error={error} again={() => refresh(true)} /></Window> : <Window title="anilog"><Loading /></Window>;
  const on = items.filter((i) => (i.status === "CURRENT" || i.status === "REPEATING") && i.media.type === kind), soon = items.filter((i) => i.media.nextAiringEpisode && ["CURRENT", "PLANNING", "REPEATING"].includes(i.status)).sort((a, b) => a.media.nextAiringEpisode!.airingAt - b.media.nextAiringEpisode!.airingAt).slice(0, 12);
  const late = items.reduce((n, i) => n + (i.status === "CURRENT" && i.media.nextAiringEpisode ? behind(i) : 0), 0);
  return <div className="columns"><div className="main"><Window title={kind === "ANIME" ? "Watching" : "Reading"} side={<span className="count">{on.length}</span>}>
      <Pick label="Kind" value={kind} onPick={setKind} options={[["ANIME", "Anime"], ["MANGA", "Manga"]]} />
      {on.length ? <ul className="now">{on.map((i) => <Going key={i.id} item={i} />)}</ul> : <div className="empty"><Posed pose={ANI.CURRENT} className="bob" /><p>{ANI.CURRENT.empty}</p><button className="go" onClick={() => go(href("ani/find"))}>Find something</button></div>}</Window></div>
    <div className="aside"><Window title="Clover says"><Says who="clover" face="happy">{error ? `${error} This is what I had from before.` : late > 5 ? `You're ${late} episodes behind. I saved your seat.` : soon[0] && soon[0].media.nextAiringEpisode!.airingAt - Date.now() / 1000 < 86400 ? `${soon[0].media.title.userPreferred} airs ${until(soon[0].media.nextAiringEpisode!.airingAt)}. I'll start the popcorn.` : `Hi, ${me.name}. The popcorn is warm.`}</Says><div className="row"><button disabled={busy} onClick={() => refresh(true)}>{busy ? "Refreshing…" : "Refresh"}</button><small>{at ? `Updated ${ago(at / 1000)}` : ""}</small></div></Window>
      <Window title="Airing soon">{soon.length ? <ul className="feed">{soon.map((i) => <li key={i.id}><button className="plain" onClick={() => openMedia(i.mediaId)}><Posed pose={ANI[i.status]} /><span><b>{i.media.title.userPreferred}</b>, episode {i.media.nextAiringEpisode!.episode}<time>{until(i.media.nextAiringEpisode!.airingAt)}, {new Date(i.media.nextAiringEpisode!.airingAt * 1000).toLocaleString("en-US", { weekday: "short", hour: "numeric", minute: "2-digit" })}</time></span></button></li>)}</ul> : <p className="quiet">Nothing on your lists is airing right now.</p>}</Window></div></div>;
}

const SORTS: Record<string, [string, (a: Item, b: Item) => number]> = { recent: ["Last updated", (a, b) => b.updatedAt - a.updatedAt], added: ["Last added", (a, b) => b.createdAt - a.createdAt], title: ["Title", (a, b) => a.media.title.userPreferred.localeCompare(b.media.title.userPreferred)], score: ["Your score", (a, b) => b.score - a.score], average: ["Everyone's score", (a, b) => (b.media.averageScore ?? 0) - (a.media.averageScore ?? 0)], year: ["Newest", (a, b) => (yearOf(b.media) ?? 0) - (yearOf(a.media) ?? 0)] };
export function Lists({ q }: { q: URLSearchParams }) {
  const { items, me, error } = useAni(), kind: Kind = q.get("kind") === "manga" ? "MANGA" : "ANIME", on = q.get("on") ?? "CURRENT", [find, setFind] = useState(""), [sort, setSort] = useState("recent"), [genre, setGenre] = useState(""), [many, setMany] = useState(60);
  const mine = useMemo(() => items.filter((i) => i.media.type === kind), [items, kind]), custom = useMemo(() => [...new Set(mine.flatMap((i) => i.lists ?? []))].sort(), [mine]), genres = useMemo(() => [...new Set(mine.flatMap((i) => i.media.genres))].sort(), [mine]);
  const isList = (LISTS as readonly string[]).includes(on), shown = useMemo(() => mine.filter((i) => (on === "ALL" || (isList ? i.status === on : i.lists?.includes(on))) && (!genre || i.media.genres.includes(genre)) && i.media.title.userPreferred.toLowerCase().includes(find.trim().toLowerCase())).sort(SORTS[sort][1]), [mine, on, genre, find, sort]); // eslint-disable-line
  const show = (p: { kind?: Kind; on?: string }) => { setMany(60); go(href("ani/lists", { kind: (p.kind ?? kind).toLowerCase(), on: p.on ?? on }), true); };
  if (!me) return <Window title="Your lists">{error ? <Trouble error={error} again={() => refresh(true)} /> : <Loading />}</Window>;
  return <Window title={on === "ALL" ? `Every ${kind.toLowerCase()}` : isList ? listName(on as List, kind) : on} side={<span className="count">{shown.length}</span>}>
    <Pick label="Kind" value={kind} onPick={(k) => show({ kind: k })} options={[["ANIME", "Anime"], ["MANGA", "Manga"]]} />
    <Pick label="List" className="second" value={on} onPick={(v) => show({ on: v })} options={[["ALL", <>All <small>{mine.length}</small></>], ...LISTS.map((s) => [s, <><Posed pose={ANI[s]} />{listName(s, kind)} <small>{mine.filter((i) => i.status === s).length}</small></>] as const), ...custom.map((c) => [c, c] as const)]} />
    <div className="filters"><input type="search" value={find} onChange={(e) => setFind(e.target.value)} placeholder="Find on this list" aria-label="Find on this list" /><select value={sort} onChange={(e) => setSort(e.target.value)} aria-label="Sort by">{Object.entries(SORTS).map(([k, [n]]) => <option key={k} value={k}>{n}</option>)}</select><select value={genre} onChange={(e) => setGenre(e.target.value)} aria-label="Genre"><option value="">Any genre</option>{genres.map((g) => <option key={g}>{g}</option>)}</select></div>
    {shown.length ? <ul className="grid">{shown.slice(0, many).map((i) => { const end = total(i.media); return <li key={i.id}><Card m={i.media} note={i.score ? <Hearts value={heartsOf(i.score, me.mediaListOptions.scoreFormat)} size={16} /> : i.status !== "PLANNING" && end ? <Bar value={Math.round((i.progress / end) * 100)} label="Progress" /> : <small>{i.progress ? `${unit(i.media)} ${i.progress}` : facts(i.media)}</small>} /></li>; })}</ul>
      : <div className="empty"><Posed pose={isList ? ANI[on as List] : ANI.PLANNING} className="bob" /><p>{find || genre ? "Nothing here matches that." : isList ? ANI[on as List].empty : "This list is empty."}</p></div>}
    {shown.length > many && <div className="row center"><button onClick={() => setMany(many + 60)}>Show more</button></div>}
  </Window>;
}

const GENRES = ["Action", "Adventure", "Comedy", "Drama", "Ecchi", "Fantasy", "Horror", "Mahou Shoujo", "Mecha", "Music", "Mystery", "Psychological", "Romance", "Sci-Fi", "Slice of Life", "Sports", "Supernatural", "Thriller"];
const seasonOf = (d: Date) => (["WINTER", "SPRING", "SUMMER", "FALL"] as const)[Math.floor(d.getMonth() / 3)];
export function Find() {
  const [kind, setKind] = useState<Kind>("ANIME"), [typed, setTyped] = useState(""), [search, setSearch] = useState(""), [mood, setMood] = useState("TRENDING_DESC"), [genre, setGenre] = useState(""), [format, setFormat] = useState(""), [year, setYear] = useState(""), [page, setPage] = useState(1);
  const now = new Date(), next = new Date(now.getFullYear(), now.getMonth() + 3, 1), anime = kind === "ANIME", y = Number(year);
  const when = mood === "season" && anime ? { season: seasonOf(now), year: now.getFullYear(), sort: ["POPULARITY_DESC"] } : mood === "next" && anime ? { season: seasonOf(next), year: next.getFullYear(), sort: ["POPULARITY_DESC"] } : { sort: [search ? "SEARCH_MATCH" : ["season", "next"].includes(mood) ? "TRENDING_DESC" : mood], ...(y ? { after: y * 10000 - 1, before: (y + 1) * 10000 } : {}) };
  const { data, error, again } = useAsk<Page<{ media: Media[] }>>("browse", { page, type: kind, adult: false, ...(search ? { search } : {}), ...(genre ? { genres: [genre] } : {}), ...(format ? { format } : {}), ...(search && mood !== "season" && mood !== "next" ? { sort: ["SEARCH_MATCH"], ...(y ? { after: y * 10000 - 1, before: (y + 1) * 10000 } : {}) } : when) });
  const set = (f: () => void) => { f(); setPage(1); };
  return <Window title="Find something">
    <form className="oneoff" onSubmit={(e) => { e.preventDefault(); set(() => setSearch(typed.trim())); }}><input className="big" type="search" value={typed} onChange={(e) => { setTyped(e.target.value); if (!e.target.value) set(() => setSearch("")); }} placeholder={anime ? "Search anime" : "Search manga"} aria-label="Search AniList" enterKeyHint="search" /><button className="go">Search</button></form>
    <Pick label="Kind" value={kind} onPick={(k) => set(() => { setKind(k); setFormat(""); })} options={[["ANIME", "Anime"], ["MANGA", "Manga"]]} />
    <Pick label="Mood" className="second" value={mood} onPick={(m) => set(() => setMood(m))} options={[["TRENDING_DESC", "Trending"], ...(anime ? [["season", "This season"], ["next", "Next season"]] as const : []), ["POPULARITY_DESC", "Most popular"], ["SCORE_DESC", "Best rated"], ["START_DATE_DESC", "Newest"]]} />
    <div className="filters"><select aria-label="Genre" value={genre} onChange={(e) => set(() => setGenre(e.target.value))}><option value="">Any genre</option>{GENRES.map((g) => <option key={g}>{g}</option>)}</select><select aria-label="Format" value={format} onChange={(e) => set(() => setFormat(e.target.value))}><option value="">Any format</option>{(anime ? ["TV", "TV_SHORT", "MOVIE", "SPECIAL", "OVA", "ONA", "MUSIC"] : ["MANGA", "NOVEL", "ONE_SHOT"]).map((f) => <option key={f} value={f}>{nice(f)}</option>)}</select><select aria-label="Year" value={year} disabled={mood === "season" || mood === "next"} onChange={(e) => set(() => setYear(e.target.value))}><option value="">Any year</option>{Array.from({ length: 60 }, (_, i) => now.getFullYear() + 1 - i).map((n) => <option key={n}>{n}</option>)}</select></div>
    {error ? <Trouble error={error} again={again} /> : !data ? <Loading /> : data.Page.media.length ? <><Grid list={data.Page.media} /><div className="row center"><button disabled={page < 2} onClick={() => { setPage(page - 1); scrollTo(0, 0); }}>‹ Back</button><small>Page {page}</small><button disabled={!data.Page.pageInfo.hasNextPage} onClick={() => { setPage(page + 1); scrollTo(0, 0); }}>More ›</button></div></> : <Says who="pixel" face="out">Nothing like that. I looked everywhere.</Says>}
  </Window>;
}

function Like({ id, type, liked, count }: { id: number; type: "ACTIVITY" | "ACTIVITY_REPLY"; liked: boolean; count: number }) {
  const [on, set] = useState(liked), attempt = useTry();
  return <button className="link" aria-pressed={on} aria-label={`Like, ${count + Number(on) - Number(liked)} so far`} onClick={async () => { set(!on); blip(); if (!(await attempt(async () => { await ask("like", { id, type }); return true; }))) set(on); else stale(type === "ACTIVITY" ? "feed" : "replies"); }}>{on ? "♥" : "♡"} {count + Number(on) - Number(liked) || ""}</button>;
}
function Replies({ id }: { id: number }) {
  const { data, error, again } = useAsk<Page<{ activityReplies: Reply[] }>>("replies", { id }), [text, setText] = useState(""), attempt = useTry();
  return <div className="replies">{error ? <p className="tip">{error}</p> : !data ? <p className="quiet">One second…</p> : data.Page.activityReplies.map((r) => <div key={r.id} className="post"><Face src={r.user.avatar.large} name={r.user.name} /><div><b>{r.user.name}</b> <small>{ago(r.createdAt)}</small><Prose text={r.text} /><Like id={r.id} type="ACTIVITY_REPLY" liked={r.isLiked} count={r.likeCount} /></div></div>)}
    <form className="oneoff" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && (await attempt(async () => { await ask("answer", { id, text: text.trim() }); return true; }))) { setText(""); stale("replies"); stale("feed"); void again(); } }}><input value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a reply" aria-label="Write a reply" /><button className="go" disabled={!text.trim()}>Send</button></form></div>;
}
function Post({ a, onGone }: { a: Activity; onGone: () => void }) {
  const { me } = useAni(), [open, setOpen] = useState(false), [sure, setSure] = useState(false), attempt = useTry();
  return <li className="post"><Face src={a.user.avatar.large} name={a.user.name} /><div><a href={a.user.siteUrl} target="_blank" rel="noreferrer"><b>{a.user.name}</b></a> <small>{ago(a.createdAt)}</small>
    {a.media ? <button className="plain about" onClick={() => openMedia(a.media!.id)}><Cover game={pic(a.media)} /><span>{a.status} {a.progress ? `${a.progress} of ` : ""}<b>{a.media.title.userPreferred}</b></span></button> : <Prose text={a.text ?? ""} />}
    <div className="row tight"><Like id={a.id} type="ACTIVITY" liked={a.isLiked} count={a.likeCount} /><button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{a.replyCount ? `${a.replyCount} ${a.replyCount === 1 ? "reply" : "replies"}` : "Reply"}</button>{a.user.id === me?.id && (sure ? <button className="link" onClick={async () => { if (await attempt(async () => { await ask("unsay", { id: a.id }); return true; })) { stale("feed"); onGone(); } }}>Really delete?</button> : <button className="link" onClick={() => setSure(true)}>Delete</button>)}</div>
    {open && <Replies id={a.id} />}</div></li>;
}
const BELLS: Record<string, string> = { AiringNotification: "tv", RelatedMediaAdditionNotification: "sprout", MediaDataChangeNotification: "pencil", FollowingNotification: "paw", ActivityLikeNotification: "heart", ActivityReplyLikeNotification: "heart", ThreadCommentLikeNotification: "heart", ThreadLikeNotification: "heart" };
function Bells() {
  const { data, error, again } = useAsk<Page<{ notifications: Bell[] }>>("bell", { page: 1, reset: true }); useEffect(() => { if (data) read(); }, [data]);
  if (error) return <Trouble error={error} again={again} />; if (!data) return <Loading />;
  const list = data.Page.notifications.filter((n) => n.id); if (!list.length) return <Says who="clover" face="shut">All quiet.</Says>;
  return <ul className="feed">{list.map((n) => { const text = n.contexts ? `${n.contexts[0] ?? ""}${n.episode}${n.contexts[1] ?? ""}${n.media?.title.userPreferred}${n.contexts[2] ?? ""}` : `${n.user?.name ?? n.media?.title.userPreferred ?? ""}${n.context ?? ""}`, link = n.activityId ? `https://anilist.co/activity/${n.activityId}` : n.message?.siteUrl ?? n.thread?.siteUrl ?? n.user?.siteUrl, inside = <><Icon name={(BELLS[n.__typename] ?? "bubble") as "bubble"} /><span>{text}<time>{ago(n.createdAt)}</time></span></>; return <li key={n.id}>{n.media ? <button className="plain" onClick={() => openMedia(n.media!.id)}>{inside}</button> : <a className="plain" href={link} target="_blank" rel="noreferrer">{inside}</a>}</li>; })}</ul>;
}
export function Feed() {
  const { me } = useAni(), [tab, setTab] = useState("friends"), [page, setPage] = useState(1), [text, setText] = useState(""), attempt = useTry(), toast = useToast();
  const { data, error, again } = useAsk<Page<{ activities: Activity[] }>>(tab === "bell" || (tab === "me" && !me) ? null : "feed", { page, ...(tab === "friends" ? { following: true } : tab === "me" ? { user: me?.id } : { talk: true }) });
  return <Window title="Feed"><Pick label="Feed" value={tab} onPick={(t) => { setTab(t); setPage(1); }} options={[["friends", "Following"], ["everyone", "Everyone"], ["me", "Mine"], ["bell", <><Icon name="bell" />Bells{me?.unreadNotificationCount ? <small>{me.unreadNotificationCount}</small> : null}</>]]} />
    {tab === "bell" ? <Bells /> : <>
      <form className="write" onSubmit={async (e) => { e.preventDefault(); if (text.trim() && (await attempt(async () => { await ask("say", { text: text.trim() }); return true; }))) { setText(""); toast("Posted to AniList."); stale("feed"); void again(); } }}><textarea rows={2} value={text} onChange={(e) => setText(e.target.value)} placeholder="What's on your mind? Everyone on AniList can see this." aria-label="Write a status for AniList" /><button className="go" disabled={!text.trim()}>Post</button></form>
      {error ? <Trouble error={error} again={again} /> : !data ? <Loading /> : <><ul className="posts">{data.Page.activities.filter((a) => a?.id && !a.media?.isAdult).map((a) => <Post key={a.id} a={a} onGone={again} />)}</ul>{!data.Page.activities.length && <Says who="pixel">Nobody has said anything. Dramatic silence.</Says>}<div className="row center"><button disabled={page < 2} onClick={() => { setPage(page - 1); scrollTo(0, 0); }}>‹ Newer</button><button disabled={!data.Page.pageInfo.hasNextPage} onClick={() => { setPage(page + 1); scrollTo(0, 0); }}>Older ›</button></div></>}</>}
  </Window>;
}

export function Profile() {
  const { me, error } = useAni(); if (!me) return <Window title="You">{error ? <Trouble error={error} again={() => refresh(true)} /> : <Loading />}</Window>;
  const a = me.statistics.anime, m = me.statistics.manga, top = Math.max(1, ...a.genres.map((g) => g.count)), f = me.favourites;
  return <div className="columns"><div className="main"><Window title="You on AniList"><div className="person"><Face src={me.avatar.large} name={me.name} /><div><h3>{me.name}</h3><a href={me.siteUrl} target="_blank" rel="noreferrer">Open on AniList</a></div></div></Window>
      <Window title="Anime"><dl className="numbers"><div><dd>{a.count}</dd><dt>titles</dt></div><div><dd>{a.episodesWatched.toLocaleString("en-US")}</dd><dt>episodes</dt></div><div><dd>{(a.minutesWatched / 1440).toFixed(1)}</dd><dt>days</dt></div><div><dd>{a.meanScore || "–"}</dd><dt>average score</dt></div></dl></Window>
      <Window title="Manga"><dl className="numbers"><div><dd>{m.count}</dd><dt>titles</dt></div><div><dd>{m.chaptersRead.toLocaleString("en-US")}</dd><dt>chapters</dt></div><div><dd>{m.volumesRead.toLocaleString("en-US")}</dd><dt>volumes</dt></div><div><dd>{m.meanScore || "–"}</dd><dt>average score</dt></div></dl></Window>
      {f.anime.nodes.length > 0 && <Window title="Favorite anime"><Row list={f.anime.nodes} /></Window>}{f.manga.nodes.length > 0 && <Window title="Favorite manga"><Row list={f.manga.nodes} /></Window>}</div>
    <div className="aside">{a.genres.length > 0 && <Window title="Mostly"><ul className="bars wide">{a.genres.map((g) => <li key={g.genre}><span>{g.genre}</span><div><i className="solid" style={{ width: `${(g.count / top) * 100}%` }} /></div><b>{g.count}</b></li>)}</ul></Window>}
      {f.characters.nodes.length > 0 && <Window title="Favorite characters"><ul className="people">{f.characters.nodes.map((c) => <li key={c.id}><a href={c.siteUrl} target="_blank" rel="noreferrer"><Face src={c.image.large} name={c.name.userPreferred} /><small>{c.name.userPreferred}</small></a></li>)}</ul></Window>}</div></div>;
}
