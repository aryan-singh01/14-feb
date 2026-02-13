"use client";

import { useEffect, useRef, useState, useCallback } from "react";

// ─────────────────────────────────────────────────────────────
// TYPES
// ─────────────────────────────────────────────────────────────
interface Song {
  title: string;
  artist: string;
  emoji: string;
  youtubeId: string;
}

interface YTPlayer {
  loadVideoById: (opts: { videoId: string; startSeconds: number }) => void;
  cueVideoById:  (opts: { videoId: string; startSeconds: number }) => void;
  playVideo:  () => void;
  pauseVideo: () => void;
  seekTo:     (seconds: number) => void;
  setVolume:  (vol: number) => void;
  destroy:    () => void;
}

declare global {
  interface Window {
    YT: {
      Player: new (
        el: string | HTMLElement,
        opts: {
          height: string;
          width: string;
          videoId: string;
          playerVars: Record<string, number>;
          events: {
            onReady: (e: { target: YTPlayer }) => void;
            onStateChange: (e: { data: number }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState: { PLAYING: number; PAUSED: number; ENDED: number; BUFFERING: number };
    };
    onYouTubeIframeAPIReady: () => void;
  }
}

// ─────────────────────────────────────────────────────────────
// DATA
// ─────────────────────────────────────────────────────────────
const SONGS: Song[] = [
  { title: "Dekha hi Nahi",                   artist: "Osho Jain",              emoji: "💝", youtubeId: "SUh018SRjVw" },
  { title: "Perfect",                      artist: "Ed Sheeran",                              emoji: "💌", youtubeId: "YLDu9-54-vQ" },
  { title: "Noor",              artist: "Abhijay Sharma",            emoji: "🌟", youtubeId: "0xtjY2u1mAc" },
  { title: "A Thousand Years",             artist: "Christina Perri",                          emoji: "🌙", youtubeId: "wUHygc2a1Vw" },
  { title: "Rakhlo Tum Chupake",                       artist: "Arpit Bala",              emoji: "📸", youtubeId: "FhDhGCEiSMo" },
  { title: "Can't Help Falling in Love",   artist: "Elvis Presley",                            emoji: "🌸", youtubeId: "4RrTABCiDhc" },
  { title: "Tera hi Rahoon",                  artist: "Gajendra Verma",                   emoji: "💕", youtubeId: "p_jYniorPfk" },
  { title: "Thinking Out Loud",            artist: "Ed Sheeran",                              emoji: "✨", youtubeId: "lbHX_car4k8" },
  { title: "Khat",                  artist: "Navjot Ahuja",  emoji: "🎵", youtubeId: "LUgpPmj6nR8" },
  { title: "Sun Sawaariya",                    artist: "Accha Insaan",                             emoji: "💖", youtubeId: "Xbaca_EnJrU" },
  { title: "NaQabil",    artist: "Khosla", emoji: "💝", youtubeId: "KtSgU9FPPq0" },
];

const COVER_HEARTS = [
  { l: "7%",  t: "10%", d: "0s",   r: "3.2s" },
  { l: "88%", t: "8%",  d: "0.6s", r: "3.8s" },
  { l: "5%",  t: "70%", d: "1.1s", r: "4s"   },
  { l: "91%", t: "68%", d: "0.3s", r: "3.5s" },
  { l: "48%", t: "4%",  d: "1.6s", r: "4.2s" },
  { l: "93%", t: "38%", d: "0.9s", r: "3.6s" },
  { l: "2%",  t: "40%", d: "2s",   r: "3.9s" },
  { l: "60%", t: "90%", d: "1.3s", r: "4.5s" },
  { l: "30%", t: "88%", d: "0.5s", r: "3.3s" },
  { l: "75%", t: "85%", d: "1.8s", r: "4.1s" },
];

const CFH_GLYPHS = ["♥", "💕", "💗", "✿", "❀"];
const BG_GLYPHS  = ["♥", "♡", "❤", "✿", "·", "❀", "✦"];



// ─────────────────────────────────────────────────────────────
// TIMELINE ITEM
// ─────────────────────────────────────────────────────────────
function TlItem({ emoji, date, title, desc }: { emoji: string; date: string; title: string; desc: string }) {
  return (
    <div className="tl-item">
      <div className="tl-dot" />
      <div className="tl-card">
        <div className="tl-emo">{emoji}</div>
        <div>
          <div className="tl-date">{date}</div>
          <div className="tl-ttl">{title}</div>
          <div className="tl-desc">{desc}</div>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// REASON CARD
// ─────────────────────────────────────────────────────────────
function ReasonCard({
  num, emoji, text, style,
}: { num: string; emoji: string; text: string; style?: React.CSSProperties }) {
  return (
    <div className="r-card" style={style}>
      <div className="r-bgnum">{num}</div>
      <div className="r-emo">{emoji}</div>
      <div className="r-txt">{text}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// PAGE HEADER
// ─────────────────────────────────────────────────────────────
function PageHdr({ tag, title }: { tag: string; title: string }) {
  return (
    <div className="pg-hdr">
      <div className="pg-tag">{tag}</div>
      <div className="pg-title">{title}</div>
    </div>
  );
}

// ─────────────────────────────────────────────────────────────
// MAIN PAGE COMPONENT
// ─────────────────────────────────────────────────────────────
export default function ValentinesPage() {
  const [cur,        setCur]        = useState(0);
  const [flipClass,  setFlipClass]  = useState<string>("");
  const [nextIdx,    setNextIdx]    = useState<number | null>(null);
  const [busy,       setBusy]       = useState(false);

  // Music
  const [isPlaying,    setIsPlaying]    = useState(false);
  const [barVisible,   setBarVisible]   = useState(false);
  const [barPulsing,   setBarPulsing]   = useState(false);
  const [toastVisible, setToastVisible] = useState(false);
  const [currentSong,  setCurrentSong]  = useState(-1);
  const [userPaused,   setUserPaused]   = useState(false);

  const ytPlayerRef    = useRef<YTPlayer | null>(null);
  const ytReadyRef     = useRef(false);
  const pendingIdxRef  = useRef(-1);
  const userPausedRef  = useRef(false);
  const currentSongRef = useRef(-1);
  const toastTimerRef  = useRef<ReturnType<typeof setTimeout> | null>(null);
  const musicStarted   = useRef(false);

  const TOTAL = SONGS.length; // 11 pages

  // ── Keep refs in sync ──
  useEffect(() => { userPausedRef.current = userPaused; }, [userPaused]);
  useEffect(() => { currentSongRef.current = currentSong; }, [currentSong]);

  // ── Show music bar after mount ──
  useEffect(() => {
    const t = setTimeout(() => setBarVisible(true), 1000);
    return () => clearTimeout(t);
  }, []);

  // ── YouTube IFrame API ──
  const loadSong = useCallback((index: number, autoplay: boolean) => {
    const s = SONGS[index];
    if (!s) return;
    if (!ytReadyRef.current) {
      pendingIdxRef.current = index;
      return;
    }

    setCurrentSong(index);
    currentSongRef.current = index;

    // Toast
    setToastVisible(true);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToastVisible(false), 3500);

    // Bar pulse
    setBarPulsing(true);
    setTimeout(() => setBarPulsing(false), 450);

    if (autoplay && !userPausedRef.current) {
      ytPlayerRef.current?.loadVideoById({ videoId: s.youtubeId, startSeconds: 0 });
    } else {
      ytPlayerRef.current?.cueVideoById({ videoId: s.youtubeId, startSeconds: 0 });
      setIsPlaying(false);
    }
  }, []);

  useEffect(() => {
    // Inject YT API script once
    if (document.getElementById("yt-api-script")) return;
    const script = document.createElement("script");
    script.id  = "yt-api-script";
    script.src = "https://www.youtube.com/iframe_api";
    document.head.appendChild(script);

    window.onYouTubeIframeAPIReady = () => {
      const container = document.getElementById("yt-player-container");
      if (!container) return;

      ytPlayerRef.current = new window.YT.Player(container, {
        height: "1", width: "1",
        videoId: SONGS[0].youtubeId,
        playerVars: { autoplay: 0, controls: 0, loop: 1, playsinline: 1, fs: 0, rel: 0, modestbranding: 1 },
        events: {
          onReady: (e) => {
            ytReadyRef.current = true;
            e.target.setVolume(70);
            if (pendingIdxRef.current >= 0) {
              loadSong(pendingIdxRef.current, true);
              pendingIdxRef.current = -1;
            }
          },
          onStateChange: (e) => {
            const S = window.YT.PlayerState;
            if (e.data === S.PLAYING) {
              setIsPlaying(true);
            } else if (e.data === S.PAUSED) {
              if (!userPausedRef.current) setIsPlaying(false);
            } else if (e.data === S.ENDED) {
              ytPlayerRef.current?.seekTo(0);
              ytPlayerRef.current?.playVideo();
            }
          },
        },
      });
    };
  }, [loadSong]);

  const handleTogglePlay = useCallback(() => {
    if (!ytReadyRef.current) return;
    if (isPlaying) {
      ytPlayerRef.current?.pauseVideo();
      setUserPaused(true);
      userPausedRef.current = true;
      setIsPlaying(false);
    } else {
      setUserPaused(false);
      userPausedRef.current = false;
      if (currentSongRef.current < 0) {
        loadSong(0, true);
      } else {
        ytPlayerRef.current?.playVideo();
        setIsPlaying(true);
      }
    }
  }, [isPlaying, loadSong]);

  // First interaction → start music
  const startMusic = useCallback(() => {
    if (musicStarted.current) return;
    musicStarted.current = true;
    if (currentSongRef.current < 0) {
      userPausedRef.current = false;
      loadSong(0, true);
    }
  }, [loadSong]);

  // ── Page flip ──
  const go = useCallback((target: number, dir?: number) => {
    if (target === cur || busy || target < 0 || target >= TOTAL) return;
    const d = dir !== undefined ? dir : target > cur ? 1 : -1;
    setBusy(true);
    setFlipClass(d > 0 ? "fwd-out" : "bwd-out");
    setNextIdx(target);

    setTimeout(() => {
      setFlipClass(d > 0 ? "fwd-in" : "bwd-in");
      setCur(target);

      setTimeout(() => {
        setFlipClass("");
        setNextIdx(null);
        setBusy(false);
        // Switch song
        if (target !== currentSongRef.current) loadSong(target, true);
      }, 560);
    }, 270);
  }, [cur, busy, TOTAL, loadSong]);

  const nav = useCallback((dir: number) => {
    const t = cur + dir;
    if (t >= 0 && t < TOTAL) go(t, dir);
  }, [cur, TOTAL, go]);

  // Keyboard navigation
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === "ArrowDown") nav(1);
      if (e.key === "ArrowLeft"  || e.key === "ArrowUp")   nav(-1);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [nav]);

  // Touch swipe
  const touchStart = useRef({ x: 0, y: 0 });
  const onTouchStart = (e: React.TouchEvent) => {
    touchStart.current = { x: e.touches[0].clientX, y: e.touches[0].clientY };
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    const dx = e.changedTouches[0].clientX - touchStart.current.x;
    const dy = e.changedTouches[0].clientY - touchStart.current.y;
    if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 38) nav(dx < 0 ? 1 : -1);
  };

  // ── Render pages ──
  const renderPage = (idx: number) => {
    switch (idx) {
      // ── COVER ──
      case 0: return (
        <div className="page cover">
          <div className="cov-dots" />
          {COVER_HEARTS.map((h, i) => (
            <span key={i} className="cfh"
              style={{ left: h.l, top: h.t, animationDelay: h.d, animationDuration: h.r,
                       fontSize: `${0.7 + (i % 3) * 0.2}rem` }}>
              {CFH_GLYPHS[i % CFH_GLYPHS.length]}
            </span>
          ))}
          <div className="cov-corner tl">✿</div>
          <div className="cov-corner tr">✿</div>
          <div className="cov-corner bl">✿</div>
          <div className="cov-corner br">✿</div>
          <div className="cov-edition">✦ Special Valentine&apos;s Edition &nbsp;·&nbsp; 2025 ✦</div>
          <div className="cov-title">Happy Valentine&apos;s<br />Day!</div>
          <div className="cov-for">a love letter magazine for</div>
          <div className="cov-name">Unnati Srivastava</div>
          <div className="cov-rule">
            <div className="cov-rule-line" />
            <div className="cov-rule-h">♥</div>
            <div className="cov-rule-line r" />
          </div>
          <div className="cov-byline">A little world built just for you — filled with everything that makes us, <em>us</em>.</div>
          <button className="cov-cta" onClick={() => nav(1)}>
            Open Your Magazine <span className="cov-arrow">→</span>
          </button>
          <div className="cov-date">February 14 &nbsp;·&nbsp; 2025</div>
          <div className="cov-issue">Vol. 1 · Issue No. 001</div>
        </div>
      );

      // ── LETTER ──
      case 1: return (
        <div className="page letter-pg">
          <div className="letter-lines" />
          <div className="ltr-hdr">
            <div className="ltr-wax">💌</div>
            <div>
              <h2>A Letter for Unnati</h2>
              <p>From the heart &nbsp;·&nbsp; With love &nbsp;·&nbsp; Always</p>
            </div>
          </div>
          <div className="ltr-card">
            <span className="ltr-dear">My dearest Unnati,</span>
           <p>Some things are too big for a text message and too important for a caption. Too overflowing, honestly, for even the best words — though I'll always keep trying to find them for you.</p> <p>So I made you this — a little magazine, a small world built entirely for you, filled with memories, reasons, and all the quiet thoughts that find their way back to you every single time.</p> <p>Like that night at 4:33 a.m., when the world was asleep and my heart was louder than my fear. No perfect plan, no rehearsed lines — just me, hopelessly certain that choosing you was the easiest and truest decision I've ever made.</p> <p>You are my favorite person to laugh with, to sit in comfortable silence with, to reach for when something wonderful — or hard — happens. You make ordinary moments feel like something I'd want to remember forever, like they matter just because you're in them.</p> <p>Thank you for being you, Unnati — for your patience, your warmth, your love, and the way you make my life feel fuller just by being in it. Truly, completely. Happy Valentine's Day. 🌹</p>
            <div className="ltr-sign">
              <span>With all the love I have,</span>
              <strong>Yours Aryan ♥</strong>
            </div>
          </div>
          <div className="pgn">02</div>
        </div>
      );

      // ── TIMELINE 1 ──
      case 2: return (
        <div className="page tl-pg">
          <PageHdr tag="✦ Our Story" title="The Timeline of Us" />
          <div className="tl-wrap">
            <TlItem emoji="🌟" date="The Very Beginning"     title="The Day We Met"               desc="Everything quietly shifted. The universe rearranged itself, and I didn't even realize until later — when I kept thinking about you. The white dress and you in my arms." />
            <TlItem emoji="☕" date="Our First Time Together" title="Where It Really Began"        desc="I remember hoping time would slow down. I didn't want it to end — that feeling hasn't changed since. Our First Kiss, I know you remember it too." />
            <TlItem emoji="🌙" date="A Late, Beautiful Night" title="When We Talked Until 3am"     desc="Some conversations you simply don't want to stop having. Every night, our talks, our reel-watching sessions, our movie dates — where time slows down and everything feels just right." />
            <TlItem emoji="🎉" date="A Favorite Memory"       title="That One Perfect Day"         desc="Nothing grand — just us, somewhere, laughing about something. But I go back to it all the time. Our late-night conversations, endless reel-watching sessions, movie dates, food dates, and those quiet moments where doing nothing with you somehow feels like everything." />
          </div>
          <div className="pgn">03</div>
        </div>
      );

      // ── TIMELINE 2 ──
      case 3: return (
        <div className="page tl-pg">
          <PageHdr tag="✦ Still Writing It" title="More Chapters of Us" />
          <div className="tl-wrap">
            <TlItem emoji="🗺️" date="Our Adventure"         title="Getting Lovingly Lost Together"  desc="The destination was never the point. It never is, with you. Just going somewhere together is always enough." />
            <TlItem emoji="🌅" date="A Quiet Moment"         title="Doing Nothing, Together"         desc="Some of my favorite memories are the ones where nothing 'happened.' Just us, content, in the same space. Even the smallest moments — like that quick kiss in the lift — stay with me longer than the grand ones ever could." />
            <TlItem emoji="😂" date="The Ongoing Joke"        title="That Thing Only We Find Funny"  desc="Nobody else would get it — and that's honestly the entire point. It's ours. Every inside joke, every shared look, even that moment when we were caught kissing — all of it belongs to just us." />
            <TlItem emoji="💕" date="Right Now · February 14" title="Today — Valentine's Day"        desc="Just one more beautiful chapter in the story. And it's just getting good, Unnati." />
          </div>
          <div className="pgn">04</div>
        </div>
      );

      // ── PHOTOS 1 ──
      case 4: return (
        <div className="page photos-pg">
          <PageHdr tag="✦ Captured Moments" title="Beautiful Memories" />
          <div className="photos-grid">
            <div className="photo-frame fr1">
              <div className="photo-polaroid">
                <img src="/her.jpeg" alt="Memory 1" />
                <div className="photo-caption">Forever my favorite smile</div>
              </div>
            </div>
            <div className="photo-frame fr2">
              <div className="photo-polaroid">
                <img src="/her1.jpeg" alt="Memory 2" />
                <div className="photo-caption">In every light, you shine</div>
              </div>
            </div>
            <div className="photo-frame fr3">
              <div className="photo-polaroid">
                <img src="/her2.jpeg" alt="Memory 3" />
                <div className="photo-caption">Just you being you ✨</div>
              </div>
            </div>
          </div>
          <div className="pgn">05</div>
        </div>
      );

      // ── PHOTOS 2 ──
      case 5: return (
        <div className="page photos-pg">
          <PageHdr tag="✦ Us Together" title="Our Story in Frames" />
          <div className="photos-grid">
            <div className="photo-frame fr1">
              <div className="photo-polaroid">
                <img src="/her4.jpeg" alt="Us 1" />
                <div className="photo-caption">Every moment with you</div>
              </div>
            </div>
            <div className="photo-frame fr2">
              <div className="photo-polaroid">
                <img src="/her5.jpeg" alt="Us 2" />
                <div className="photo-caption">Making memories together</div>
              </div>
            </div>
            <div className="photo-frame fr3">
              <div className="photo-polaroid">
                <img src="/us2.jpeg" alt="Us 3" />
                <div className="photo-caption">Where we belong 💕</div>
              </div>
            </div>
          </div>
          <div className="pgn">06</div>
        </div>
      );

      // ── REASONS 1 ──
      case 6: return (
        <div className="page reasons-pg">
          <PageHdr tag="✦ From the Heart" title="Reasons I Love You, Unnati" />
          <div className="r-grid">
            <ReasonCard num="1" emoji="✨" text="The way your whole face lights up when you laugh — genuinely lights up" />
            <ReasonCard num="2" emoji="💬" text="How you actually listen — really, deeply listen — like what I'm saying matters" />
            <ReasonCard num="3" emoji="🌙" text="You make ordinary evenings feel like the best nights I've ever had" />
            <ReasonCard num="4" emoji="🧠" text="You're brilliant in the most quiet, unexpected, beautiful ways" />
            <ReasonCard num="5" emoji="😌" text="Silence with you is never uncomfortable — it's the coziest place I know" />
            <ReasonCard num="6" emoji="💪" text="You handle hard things with such graceful, quiet strength" />
            <ReasonCard num="7" emoji="🌸" text="Your kindness — to me, to others, to strangers — it's one of a kind" />
            <ReasonCard num="8" emoji="🎯" text="You just get me. No explaining needed. No performance. Just — you." />
            <ReasonCard num="∞" emoji="💕" text="And mostly, Unnati — just because it's you. That's reason enough for everything." style={{ gridColumn: "span 2" }} />
          </div>
          <div className="pgn">07</div>
        </div>
      );

      // ── REASONS 2 ──
      case 7: return (
        <div className="page reasons-pg">
          <PageHdr tag="✦ Honestly, Still Going" title="A Few More, Because…" />
          <div className="r-grid">
            {[
              { n: "+", e: "☀️", t: "You make mornings worth waking up for — genuinely" },
              { n: "+", e: "🎵", t: "Your taste is actually perfect (this is not up for debate)" },
              { n: "+", e: "😊", t: "Your smile — every single time — still makes everything better" },
              { n: "+", e: "🤝", t: "You're the first person I want to call. Every time. Good or hard." },
              { n: "+", e: "🌿", t: "The little things you do — the ones you don't even notice — are everything" },
              { n: "+", e: "🎀", t: "The way you care — deeply and without making it a show" },
              { n: "+", e: "🌺", t: "You make me want to be better — just by being who you are" },
              { n: "+", e: "🫶", t: "Everything feels more okay when you're around" },
            ].map((r, i) => (
              <ReasonCard key={i} num={r.n} emoji={r.e} text={r.t} style={{ animationDelay: `${0.05 + i * 0.055}s` }} />
            ))}
            <ReasonCard num="♾" emoji="💖" text="This list has no end, Unnati. That's the honest truth of it."
              style={{ gridColumn: "span 2", borderTopColor: "#D4436A", animationDelay: ".45s" }} />
          </div>
          <div className="pgn">08</div>
        </div>
      );

      // ── FAVORITES ──
      case 8: return (
        <div className="page faves-pg">
          <PageHdr tag="✦ The Good Stuff" title="Our Favorite Things" />
          <div className="f-grid">
            {[
              { label: "🎵 Our Song",  color: "#D4436A", bg: "#D4436A", val: "That one — the moment it starts, we both just know" },
              { label: "🎬 Our Films",  color: "#C9954A", bg: "#C9954A", val: "The ones we've watched together — The Notebook, Zootopia, To All the Boys I've Loved Before, After You — and the series we always come back to, like HIMYM and Friends. Somehow, they feel different every time, just because we're watching them together." },
              { label: "📍 Our Place", color: "#2890A8", bg: "#70B8C8", val: "That spot that quietly became ours without us deciding it" },
            ].map((f, i) => (
              <div key={i} className="f-card">
                <div className="f-glow" style={{ background: f.bg }} />
                <div className="f-lbl" style={{ color: f.color }}>{f.label}</div>
                <div className="f-val">{f.val}</div>
              </div>
            ))}
            <div className="f-card wide">
              <div className="f-glow" style={{ background: "#90C0A0" }} />
              <div className="f-lbl" style={{ color: "#3A8050" }}>🌿 Our Thing</div>
              <div className="f-val">That one ritual, habit, or shared weirdness that is uniquely, beautifully us ✨</div>
            </div>
          </div>
          <div className="pgn">09</div>
        </div>
      );

      // ── WHAT'S NEXT ──
      case 9: return (
        <div className="page next-pg">
          <div className="next-rings">
            {[320, 210, 110].map((s, i) => (
              <div key={i} className="next-ring"
                style={{ width: s, height: s, animationDelay: `${i * 1.5}s` }} />
            ))}
          </div>
          <div className="next-heart">💖</div>
          <div className="next-title">Here&apos;s to What&apos;s Next</div>
          <div className="next-body">
            Not a grand plan. Just the quiet, honest thrill of knowing that we get to keep going — and how lucky I feel that &quot;we&quot; is even a word I get to use.
          </div>
          <div className="next-pills">
            {[
              ["🌅", "More mornings that feel like a gift"],
              ["🗺️", "More adventures, planned and accidentally perfect"],
              ["😂", "More laughing until neither of us can stop"],
              ["💕", "More of this — whatever this beautiful thing is, Unnati"],
            ].map(([icon, text], i) => (
              <div key={i} className="n-pill" style={{ animationDelay: `${0.1 + i * 0.1}s` }}>
                <span>{icon}</span> {text}
              </div>
            ))}
          </div>
          <div className="pgn">10</div>
        </div>
      );

      // ── BACK COVER ──
      case 10: return (
        <div className="page bc-pg">
          <div className="bc-dots" />
          <div className="bc-bigheart">💝</div>
          <div className="bc-title">Happy Valentine&apos;s Day,</div>
          <div className="bc-name">Unnati Srivastava</div>
          <div className="bc-sub">Thank you for being you — and for being mine ♥</div>
          <div className="bc-badge"><span>💕</span> Made with love, just for you</div>
          <div className="bc-hearts">💗 💝 💖</div>
          <div className="bc-foot">February 14 &nbsp;·&nbsp; A Love Story, Vol. 1 &nbsp;·&nbsp; Made with ♥</div>
        </div>
      );

      default: return null;
    }
  };

  const activeSong = currentSong >= 0 ? SONGS[currentSong] : SONGS[0];

  return (
    <>
      {/* ── Google Fonts ── */}
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400;1,600&family=Pacifico&family=Quicksand:wght@300;400;500;600;700&family=Dancing+Script:wght@400;600;700&display=swap');

        :root {
          --rose:        #D4436A;
          --rose-light:  #E8698A;
          --rose-pale:   #FDE8EE;
          --rose-deep:   #A8294A;
          --blush:       #FFCCD5;
          --petal:       #FFE4ED;
          --gold:        #C9954A;
          --text-dark:   #2C1018;
          --text-mid:    #6B3446;
          --text-light:  #A07080;
          --text-ghost:  #D4A8B8;
          --shadow-card: 0 4px 18px rgba(180,50,80,0.13);
          --shadow-deep: 0 24px 64px rgba(80,10,30,0.18);
        }

        *, *::before, *::after { margin:0; padding:0; box-sizing:border-box; }
        html, body { height:100%; }

        body {
          min-height:100vh; font-family:'Quicksand',sans-serif; overflow:hidden;
          background:#FBF0F4;
          background-image:
            radial-gradient(ellipse at 20% 20%, #FFE8EF 0%, transparent 55%),
            radial-gradient(ellipse at 80% 80%, #FFF0E8 0%, transparent 55%),
            radial-gradient(ellipse at 60% 10%, #FFE4ED 0%, transparent 40%);
        }

        /* BG petals */
        .petal-float { position:absolute; opacity:0; color:var(--rose-light); animation:petalRise linear infinite; user-select:none; }
        @keyframes petalRise {
          0%  { transform:translateY(105vh) rotate(0deg)   scale(0.8); opacity:0; }
          8%  { opacity:0.4; }
          92% { opacity:0.18; }
          100%{ transform:translateY(-8vh)  rotate(400deg) scale(1.1); opacity:0; }
        }

        /* Pages */
        .page {
          position:absolute; inset:0; border-radius:3px 22px 22px 3px; overflow:hidden;
          display:flex; flex-direction:column; background:white;
          box-shadow:var(--shadow-deep), inset -1px 0 0 rgba(255,255,255,0.8);
        }
        .page::before {
          content:''; position:absolute; top:0; left:0; width:16px; height:100%;
          background:linear-gradient(to right,rgba(0,0,0,.07),transparent); pointer-events:none; z-index:200;
        }
        .page::after {
          content:''; position:absolute; top:0; right:0; width:2px; height:100%;
          background:linear-gradient(to bottom,rgba(255,255,255,.6),transparent,rgba(255,255,255,.4)); pointer-events:none; z-index:200;
        }

        /* Flip animations */
        .fwd-out { animation:fwdOut .55s cubic-bezier(.55,0,.45,1) forwards; transform-origin:left center;  pointer-events:none; z-index:50; }
        .fwd-in  { animation:fwdIn  .55s cubic-bezier(.55,0,.45,1) forwards; transform-origin:left center;  pointer-events:none; z-index:40; }
        .bwd-out { animation:bwdOut .55s cubic-bezier(.55,0,.45,1) forwards; transform-origin:right center; pointer-events:none; z-index:50; }
        .bwd-in  { animation:bwdIn  .55s cubic-bezier(.55,0,.45,1) forwards; transform-origin:right center; pointer-events:none; z-index:40; }
        @keyframes fwdOut { 0%{transform:perspective(1400px) rotateY(0deg);  opacity:1} 100%{transform:perspective(1400px) rotateY(-88deg);opacity:0} }
        @keyframes fwdIn  { 0%{transform:perspective(1400px) rotateY(88deg); opacity:0} 100%{transform:perspective(1400px) rotateY(0deg);  opacity:1} }
        @keyframes bwdOut { 0%{transform:perspective(1400px) rotateY(0deg);  opacity:1} 100%{transform:perspective(1400px) rotateY(88deg); opacity:0} }
        @keyframes bwdIn  { 0%{transform:perspective(1400px) rotateY(-88deg);opacity:0} 100%{transform:perspective(1400px) rotateY(0deg);  opacity:1} }

        /* Nav buttons */
        .nav-btn {
          background:white; border:none; border-radius:50%; width:50px; height:50px;
          display:flex; align-items:center; justify-content:center; cursor:pointer;
          box-shadow:var(--shadow-card); color:var(--rose); font-size:1.5rem; line-height:1;
          transition:all .2s ease; flex-shrink:0;
        }
        .nav-btn:hover:not(:disabled){ transform:scale(1.1); background:var(--petal); box-shadow:0 8px 22px rgba(212,67,106,.28); }
        .nav-btn:disabled{ opacity:.25; cursor:default; }

        /* Dots */
        .dot { width:7px; height:7px; border-radius:50%; background:var(--blush); cursor:pointer; transition:all .3s ease; flex-shrink:0; }
        .dot.active { background:var(--rose); width:20px; border-radius:4px; }

        /* Page num */
        .pgn { position:absolute; bottom:10px; right:14px; font-size:.6rem; color:var(--text-ghost); letter-spacing:.08em; z-index:10; }

        /* Shared header */
        .pg-tag   { display:inline-block; background:var(--petal); color:var(--rose); font-size:.58rem; font-weight:700; letter-spacing:.18em; text-transform:uppercase; padding:4px 14px; border-radius:20px; margin-bottom:6px; }
        .pg-title { font-family:'Cormorant Garamond',serif; font-size:clamp(1.2rem,3vw,1.6rem); color:var(--text-dark); font-style:italic; font-weight:400; line-height:1.2; }
        .pg-hdr   { text-align:center; margin-bottom:16px; flex-shrink:0; }

        /* ── COVER ── */
        .cover {
          background:radial-gradient(ellipse at 30% 30%,#FFE8F0 0%,transparent 60%),
                     radial-gradient(ellipse at 70% 75%,#FFF0E8 0%,transparent 55%),#FFF5F8;
          align-items:center; justify-content:center; text-align:center; padding:28px 34px 22px; position:relative; overflow:hidden;
        }
        .cov-dots { position:absolute; inset:0; background-image:radial-gradient(circle,#F8C8D8 1.5px,transparent 1.5px); background-size:26px 26px; opacity:.22; pointer-events:none; }
        .cov-corner { position:absolute; font-size:1.1rem; opacity:.28; color:var(--rose); pointer-events:none; animation:cPulse 3s ease-in-out infinite; }
        .cov-corner.tl{top:13px;left:13px} .cov-corner.tr{top:13px;right:13px;animation-delay:.5s}
        .cov-corner.bl{bottom:13px;left:13px;animation-delay:1s} .cov-corner.br{bottom:13px;right:13px;animation-delay:1.5s}
        @keyframes cPulse{ 0%,100%{opacity:.22;transform:scale(1)} 50%{opacity:.45;transform:scale(1.1)} }
        .cov-edition { font-size:.58rem; color:var(--text-light); letter-spacing:.2em; text-transform:uppercase; margin-bottom:8px; position:relative; z-index:2; }
        .cov-title { font-family:'Pacifico',cursive; font-size:clamp(1.6rem,4.8vw,2.7rem); color:var(--rose); line-height:1.15; margin-bottom:4px; position:relative; z-index:2; text-shadow:0 3px 18px rgba(212,67,106,.18); animation:titleShimmer 4s ease-in-out infinite; }
        @keyframes titleShimmer { 0%,100%{text-shadow:0 3px 18px rgba(212,67,106,.18)} 50%{text-shadow:0 3px 30px rgba(212,67,106,.38)} }
        .cov-for { font-family:'Cormorant Garamond',serif; font-style:italic; font-size:.88rem; color:var(--text-light); letter-spacing:.08em; margin-bottom:1px; position:relative; z-index:2; }
        .cov-name { font-family:'Dancing Script',cursive; font-size:clamp(1.9rem,5.5vw,3.1rem); font-weight:700; color:var(--rose-deep); line-height:1.1; margin-bottom:14px; position:relative; z-index:2; animation:nameGlow 3s ease-in-out infinite; }
        @keyframes nameGlow { 0%,100%{filter:drop-shadow(0 2px 8px rgba(168,41,74,.2))} 50%{filter:drop-shadow(0 4px 18px rgba(168,41,74,.42))} }
        .cov-rule { display:flex; align-items:center; gap:10px; margin:0 auto 12px; max-width:260px; position:relative; z-index:2; }
        .cov-rule-line { flex:1; height:1px; background:linear-gradient(to right,transparent,var(--rose-light)); }
        .cov-rule-line.r { background:linear-gradient(to left,transparent,var(--rose-light)); }
        .cov-rule-h { color:var(--rose); font-size:.9rem; }
        .cov-byline { font-family:'Cormorant Garamond',serif; font-size:.82rem; color:var(--text-mid); font-style:italic; max-width:295px; line-height:1.55; margin-bottom:20px; position:relative; z-index:2; }
        .cov-cta { background:linear-gradient(135deg,var(--rose) 0%,var(--rose-deep) 100%); color:white; border:none; border-radius:50px; padding:11px 32px; font-family:'Quicksand',sans-serif; font-weight:700; font-size:.84rem; letter-spacing:.08em; cursor:pointer; position:relative; z-index:2; box-shadow:0 8px 26px rgba(168,41,74,.35); transition:all .3s ease; display:inline-flex; align-items:center; gap:8px; }
        .cov-cta:hover { transform:translateY(-3px); box-shadow:0 14px 34px rgba(168,41,74,.45); }
        .cov-arrow { transition:transform .2s ease; }
        .cov-cta:hover .cov-arrow { transform:translateX(4px); }
        .cov-date  { margin-top:12px; font-size:.62rem; color:var(--text-ghost); letter-spacing:.1em; text-transform:uppercase; position:relative; z-index:2; }
        .cov-issue { position:absolute; bottom:14px; right:16px; font-size:.56rem; color:var(--text-ghost); letter-spacing:.08em; z-index:2; }
        .cov-hearts { position:absolute; inset:0; pointer-events:none; z-index:1; }
        .cfh { position:absolute; opacity:0; color:var(--rose); animation:cFloat ease-in-out infinite; }
        @keyframes cFloat { 0%{transform:translateY(0) rotate(-5deg);opacity:0} 15%{opacity:.55} 50%{transform:translateY(-18px) rotate(5deg);opacity:.6} 85%{opacity:.42} 100%{transform:translateY(0) rotate(-5deg);opacity:0} }

        /* ── LETTER ── */
        .letter-pg { background:#FFFCF8; padding:26px 36px 20px; position:relative; overflow:hidden; }
        .letter-lines { position:absolute; inset:0; opacity:.28; pointer-events:none; background-image:repeating-linear-gradient(to bottom,transparent 0px,transparent 26px,#FFE4EE 26px,#FFE4EE 27px); }
        .letter-lines::before { content:''; position:absolute; top:0; left:44px; bottom:0; width:1px; background:rgba(212,67,106,.22); }
        .ltr-hdr { display:flex; align-items:center; gap:12px; margin-bottom:16px; position:relative; z-index:2; }
        .ltr-wax { width:44px; height:44px; flex-shrink:0; background:radial-gradient(circle at 40% 35%,#E86080 0%,var(--rose-deep) 100%); border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:1.3rem; box-shadow:0 4px 14px rgba(168,41,74,.35); animation:waxPulse 3s ease-in-out infinite; }
        @keyframes waxPulse { 0%,100%{box-shadow:0 4px 14px rgba(168,41,74,.35)} 50%{box-shadow:0 6px 20px rgba(168,41,74,.55)} }
        .ltr-hdr h2 { font-family:'Cormorant Garamond',serif; font-size:1.15rem; color:var(--rose); font-style:italic; font-weight:600; }
        .ltr-hdr p  { font-size:.62rem; color:var(--text-light); letter-spacing:.1em; text-transform:uppercase; }
        .ltr-card { background:rgba(255,255,255,.85); border-radius:16px; padding:20px 22px 16px; box-shadow:0 4px 22px rgba(212,67,106,.09); border:1px solid rgba(212,67,106,.1); position:relative; z-index:2; overflow-y:auto; max-height:calc(100% - 80px); }
        .ltr-dear { display:block; font-family:'Dancing Script',cursive; font-size:1.2rem; color:var(--rose); margin-bottom:10px; }
        .ltr-card p { font-family:'Dancing Script',cursive; font-size:.98rem; color:var(--text-dark); line-height:1.9; margin-bottom:9px; }
        .ltr-sign { display:flex; flex-direction:column; align-items:flex-end; margin-top:12px; gap:1px; }
        .ltr-sign span  { font-family:'Dancing Script',cursive; font-size:.92rem; color:var(--text-mid); }
        .ltr-sign strong{ font-family:'Dancing Script',cursive; font-size:1.4rem; color:var(--rose-deep); }

        /* ── TIMELINE ── */
        .tl-pg { background:radial-gradient(ellipse at 0% 100%,#FFF0E8 0%,transparent 50%),#FFF5F8; padding:24px 30px 16px; overflow-y:auto; }
        .tl-wrap { position:relative; padding-left:28px; }
        .tl-wrap::before { content:''; position:absolute; left:8px; top:6px; bottom:6px; width:2px; background:linear-gradient(to bottom,var(--rose),var(--blush)); border-radius:2px; }
        .tl-item { position:relative; margin-bottom:15px; opacity:0; transform:translateX(-8px); animation:tlIn .4s ease forwards; }
        .tl-item:nth-child(1){animation-delay:.05s} .tl-item:nth-child(2){animation-delay:.14s} .tl-item:nth-child(3){animation-delay:.23s} .tl-item:nth-child(4){animation-delay:.32s}
        @keyframes tlIn { to{opacity:1;transform:translateX(0)} }
        .tl-dot { position:absolute; left:-24px; top:12px; width:16px; height:16px; border-radius:50%; background:linear-gradient(135deg,var(--rose),var(--rose-deep)); border:2.5px solid white; box-shadow:0 2px 8px rgba(212,67,106,.4); }
        .tl-card { background:white; border-radius:13px; padding:11px 13px; box-shadow:var(--shadow-card); border-left:3px solid var(--rose-light); display:flex; gap:10px; align-items:flex-start; }
        .tl-emo  { font-size:1.45rem; flex-shrink:0; margin-top:1px; }
        .tl-date { font-size:.58rem; color:var(--rose); font-weight:700; letter-spacing:.12em; text-transform:uppercase; margin-bottom:2px; }
        .tl-ttl  { font-family:'Cormorant Garamond',serif; font-style:italic; font-size:.98rem; color:var(--text-dark); margin-bottom:2px; }
        .tl-desc { font-size:.74rem; color:var(--text-mid); line-height:1.45; }

        /* ── PHOTOS PAGES ── */
        .photos-pg {
          background: radial-gradient(ellipse at 50% 0%, #FFE8F0 0%, transparent 50%),
                      radial-gradient(ellipse at 0% 100%, #FFF0E8 0%, transparent 45%),
                      #FFF8FC;
          padding: 24px 30px 16px;
          overflow-y: auto;
        }

        .photos-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
          gap: 18px;
          margin-top: 12px;
          padding: 8px;
        }

        .photo-frame {
          opacity: 0;
          animation: photoFadeIn 0.6s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
        }

        .photo-frame.fr1 { animation-delay: 0.1s; }
        .photo-frame.fr2 { animation-delay: 0.25s; }
        .photo-frame.fr3 { animation-delay: 0.4s; }

        @keyframes photoFadeIn {
          from {
            opacity: 0;
            transform: translateY(20px) rotate(-2deg);
          }
          to {
            opacity: 1;
            transform: translateY(0) rotate(0deg);
          }
        }

        .photo-polaroid {
          background: white;
          border-radius: 8px;
          padding: 12px 12px 40px;
          box-shadow: 0 8px 28px rgba(212, 67, 106, 0.15),
                      0 2px 8px rgba(0, 0, 0, 0.08);
          transition: all 0.3s cubic-bezier(0.34, 1.56, 0.64, 1);
          transform: rotate(-1deg);
          position: relative;
        }

        .photo-frame:nth-child(even) .photo-polaroid {
          transform: rotate(1deg);
        }

        .photo-polaroid:hover {
          transform: rotate(0deg) translateY(-8px) scale(1.02);
          box-shadow: 0 16px 44px rgba(212, 67, 106, 0.25),
                      0 4px 12px rgba(0, 0, 0, 0.12);
        }

        .photo-polaroid::before {
          content: '';
          position: absolute;
          top: 6px;
          left: 50%;
          transform: translateX(-50%);
          width: 30px;
          height: 4px;
          background: linear-gradient(90deg, transparent, rgba(212, 67, 106, 0.15), transparent);
          border-radius: 2px;
        }

        .photo-polaroid img {
          width: 100%;
          height: 220px;
          object-fit: cover;
          border-radius: 4px;
          display: block;
          background: #f0f0f0;
        }

        .photo-caption {
          font-family: 'Dancing Script', cursive;
          font-size: 0.95rem;
          color: var(--text-mid);
          text-align: center;
          margin-top: 14px;
          line-height: 1.4;
          font-weight: 600;
        }

        /* Paper texture overlay */
        .photo-polaroid::after {
          content: '';
          position: absolute;
          inset: 0;
          background-image: 
            repeating-linear-gradient(
              0deg,
              transparent,
              transparent 2px,
              rgba(212, 67, 106, 0.015) 2px,
              rgba(212, 67, 106, 0.015) 4px
            );
          pointer-events: none;
          border-radius: 8px;
        }

        /* ── REASONS ── */
        .reasons-pg { background:#FFF8FC; padding:22px 26px 12px; overflow-y:auto; }
        .r-grid { display:grid; grid-template-columns:1fr 1fr; gap:9px; margin-top:12px; }
        .r-card { background:white; border-radius:13px; padding:12px 11px 10px; box-shadow:var(--shadow-card); display:flex; flex-direction:column; gap:5px; border-top:3px solid var(--rose-light); position:relative; overflow:hidden; opacity:0; animation:cardPop .4s cubic-bezier(.175,.885,.32,1.275) forwards; transition:transform .2s ease,box-shadow .2s ease; }
        .r-card:hover { transform:translateY(-3px); box-shadow:0 10px 26px rgba(212,67,106,.2); }
        .r-card:nth-child(1){animation-delay:.05s;border-top-color:#D4436A} .r-card:nth-child(2){animation-delay:.10s;border-top-color:#E87070}
        .r-card:nth-child(3){animation-delay:.15s;border-top-color:#E8A060} .r-card:nth-child(4){animation-delay:.20s;border-top-color:#90C0A0}
        .r-card:nth-child(5){animation-delay:.25s;border-top-color:#A08BC8} .r-card:nth-child(6){animation-delay:.30s;border-top-color:#70B8C8}
        .r-card:nth-child(7){animation-delay:.35s;border-top-color:#E87890} .r-card:nth-child(8){animation-delay:.40s;border-top-color:#D4B070}
        .r-card:nth-child(9){animation-delay:.45s;border-top-color:#D4436A;grid-column:span 2}
        @keyframes cardPop { from{opacity:0;transform:scale(.88)} to{opacity:1;transform:scale(1)} }
        .r-bgnum { position:absolute; right:7px; bottom:1px; font-family:'Cormorant Garamond',serif; font-size:2.3rem; font-weight:700; color:rgba(212,67,106,.07); line-height:1; }
        .r-emo  { font-size:1.2rem; }
        .r-txt  { font-size:.76rem; font-weight:600; color:var(--text-dark); line-height:1.38; padding-right:20px; }

        /* ── FAVORITES ── */
        .faves-pg { background:radial-gradient(ellipse at 20% 80%,#FFF0E8 0%,transparent 50%),#FFF5F8; padding:22px 26px 12px; overflow-y:auto; }
        .f-grid { display:grid; grid-template-columns:1fr 1fr; gap:11px; margin-top:12px; }
        .f-card { background:white; border-radius:15px; padding:13px 13px 11px; box-shadow:var(--shadow-card); position:relative; overflow:hidden; opacity:0; animation:sUp .4s ease forwards; }
        .f-card.wide { grid-column:span 2; }
        .f-card:nth-child(1){animation-delay:.05s} .f-card:nth-child(2){animation-delay:.12s} .f-card:nth-child(3){animation-delay:.19s} .f-card:nth-child(4){animation-delay:.26s} .f-card:nth-child(5){animation-delay:.33s}
        @keyframes sUp { from{opacity:0;transform:translateY(10px)} to{opacity:1;transform:translateY(0)} }
        .f-glow { position:absolute; top:-20px; right:-20px; width:70px; height:70px; border-radius:50%; opacity:.09; }
        .f-lbl  { font-size:.58rem; font-weight:700; letter-spacing:.14em; text-transform:uppercase; margin-bottom:5px; display:flex; align-items:center; gap:5px; }
        .f-val  { font-family:'Dancing Script',cursive; font-size:1.03rem; color:var(--text-dark); font-weight:700; line-height:1.35; }

        /* ── WHAT'S NEXT ── */
        .next-pg { background:radial-gradient(ellipse at 50% 0%,#FFE4ED 0%,transparent 55%),radial-gradient(ellipse at 50% 100%,#FFF0E8 0%,transparent 50%),#FFF8F5; align-items:center; justify-content:center; text-align:center; padding:28px 38px 20px; position:relative; overflow:hidden; }
        .next-rings { position:absolute; inset:0; pointer-events:none; z-index:0; display:flex; align-items:center; justify-content:center; }
        .next-ring  { position:absolute; border-radius:50%; border:1px solid rgba(212,67,106,.12); animation:ringB 5s ease-in-out infinite; }
        @keyframes ringB { 0%,100%{transform:scale(1);opacity:.6} 50%{transform:scale(1.04);opacity:1} }
        .next-heart { font-size:3.6rem; position:relative; z-index:2; margin-bottom:12px; animation:hbeat 1.5s ease-in-out infinite; filter:drop-shadow(0 4px 14px rgba(212,67,106,.3)); }
        @keyframes hbeat { 0%,100%{transform:scale(1)} 15%{transform:scale(1.16)} 30%{transform:scale(1)} 45%{transform:scale(1.1)} 60%{transform:scale(1)} }
        .next-title { font-family:'Pacifico',cursive; font-size:clamp(1.4rem,3.8vw,1.9rem); color:var(--rose); margin-bottom:10px; line-height:1.2; position:relative; z-index:2; }
        .next-body  { font-family:'Cormorant Garamond',serif; font-size:1.02rem; font-style:italic; color:var(--text-mid); line-height:1.75; max-width:380px; position:relative; z-index:2; margin-bottom:18px; }
        .next-pills { display:flex; flex-direction:column; gap:8px; width:100%; max-width:360px; position:relative; z-index:2; }
        .n-pill { background:white; border-radius:50px; padding:9px 18px; display:flex; align-items:center; gap:10px; box-shadow:var(--shadow-card); font-size:.8rem; font-weight:600; color:var(--text-dark); border:1px solid rgba(212,67,106,.08); opacity:0; animation:sUp .4s ease forwards; }

        /* ── BACK COVER ── */
        .bc-pg { background:linear-gradient(150deg,var(--rose) 0%,#B02050 55%,#7A1030 100%); align-items:center; justify-content:center; text-align:center; padding:32px 38px 24px; position:relative; overflow:hidden; }
        .bc-dots { position:absolute; inset:0; background-image:radial-gradient(circle,rgba(255,255,255,.12) 1px,transparent 1px); background-size:22px 22px; pointer-events:none; }
        .bc-bigheart { font-size:4.4rem; position:relative; z-index:2; margin-bottom:12px; animation:hbeat 1.5s ease-in-out infinite; filter:drop-shadow(0 6px 20px rgba(0,0,0,.2)); }
        .bc-title { font-family:'Pacifico',cursive; color:white; font-size:clamp(1.5rem,3.8vw,2.1rem); margin-bottom:6px; text-shadow:0 4px 16px rgba(0,0,0,.2); position:relative; z-index:2; line-height:1.2; }
        .bc-name  { font-family:'Dancing Script',cursive; font-size:clamp(1.7rem,4.4vw,2.5rem); color:rgba(255,255,255,.92); font-weight:700; margin-bottom:5px; position:relative; z-index:2; }
        .bc-sub   { font-family:'Cormorant Garamond',serif; font-style:italic; color:rgba(255,255,255,.74); font-size:1.0rem; margin-bottom:20px; position:relative; z-index:2; }
        .bc-badge { background:rgba(255,255,255,.15); backdrop-filter:blur(10px); border:1px solid rgba(255,255,255,.25); border-radius:50px; padding:10px 24px; display:inline-flex; align-items:center; gap:8px; color:white; font-size:.78rem; font-weight:600; letter-spacing:.05em; position:relative; z-index:2; margin-bottom:16px; }
        .bc-hearts{ display:flex; gap:14px; font-size:1.65rem; position:relative; z-index:2; animation:hbeat 1.5s ease-in-out .3s infinite; }
        .bc-foot  { position:absolute; bottom:14px; color:rgba(255,255,255,.4); font-size:.58rem; letter-spacing:.14em; text-transform:uppercase; z-index:2; }

        /* ── MUSIC PLAYER ── */
        .music-bar {
          position:fixed; bottom:18px; left:50%;
          transform:translateX(-50%) translateY(80px);
          z-index:1000; background:rgba(255,255,255,.82); backdrop-filter:blur(18px);
          border:1px solid rgba(212,67,106,.18); border-radius:60px;
          padding:9px 18px 9px 12px; display:flex; align-items:center; gap:12px;
          box-shadow:0 8px 32px rgba(168,41,74,.18),0 2px 8px rgba(0,0,0,.06);
          transition:transform .5s cubic-bezier(.34,1.56,.64,1),opacity .4s ease;
          opacity:0; min-width:240px; max-width:90vw;
        }
        .music-bar.visible { transform:translateX(-50%) translateY(0); opacity:1; }
        .music-bar.pulsing { animation:barPulse .4s ease; }
        @keyframes barPulse { 0%{transform:translateX(-50%) scale(1)} 40%{transform:translateX(-50%) scale(1.04)} 100%{transform:translateX(-50%) scale(1)} }
        .music-art { width:36px; height:36px; border-radius:50%; background:linear-gradient(135deg,var(--rose) 0%,var(--rose-deep) 100%); display:flex; align-items:center; justify-content:center; font-size:1.1rem; flex-shrink:0; animation:spinArt 8s linear infinite; animation-play-state:paused; box-shadow:0 3px 10px rgba(168,41,74,.3); }
        .music-art.playing { animation-play-state:running; }
        @keyframes spinArt { from{transform:rotate(0deg)} to{transform:rotate(360deg)} }
        .music-info { flex:1; overflow:hidden; min-width:0; }
        .music-title  { font-size:.72rem; font-weight:700; color:var(--text-dark); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:block; }
        .music-artist { font-size:.62rem; color:var(--text-light); white-space:nowrap; overflow:hidden; text-overflow:ellipsis; display:block; }
        .music-label  { font-size:.56rem; color:var(--rose); font-weight:700; letter-spacing:.1em; text-transform:uppercase; display:block; line-height:1; margin-bottom:1px; }
        .music-eq { display:flex; align-items:flex-end; gap:2px; height:18px; flex-shrink:0; }
        .music-eq span { display:block; width:3px; border-radius:2px; background:var(--rose); animation:eqBar .6s ease-in-out infinite alternate; }
        .music-eq span:nth-child(1){height:60%;animation-delay:0s;animation-duration:.5s}
        .music-eq span:nth-child(2){height:100%;animation-delay:.1s;animation-duration:.7s}
        .music-eq span:nth-child(3){height:70%;animation-delay:.2s;animation-duration:.4s}
        .music-eq span:nth-child(4){height:45%;animation-delay:.05s;animation-duration:.6s}
        @keyframes eqBar { from{transform:scaleY(.25);opacity:.6} to{transform:scaleY(1);opacity:1} }
        .music-eq.paused span { animation-play-state:paused; transform:scaleY(0.3); opacity:.4; }
        .music-play-btn { width:32px; height:32px; border-radius:50%; background:linear-gradient(135deg,var(--rose) 0%,var(--rose-deep) 100%); border:none; cursor:pointer; display:flex; align-items:center; justify-content:center; font-size:.75rem; color:white; box-shadow:0 3px 10px rgba(168,41,74,.3); transition:all .2s ease; flex-shrink:0; }
        .music-play-btn:hover { transform:scale(1.1); box-shadow:0 5px 16px rgba(168,41,74,.45); }

        /* ── SONG TOAST ── */
        .song-toast {
          position:fixed; top:16px; left:50%;
          transform:translateX(-50%) translateY(-70px);
          z-index:1001; background:rgba(255,255,255,.9); backdrop-filter:blur(14px);
          border:1px solid rgba(212,67,106,.2); border-radius:50px;
          padding:8px 20px 8px 12px; display:flex; align-items:center; gap:8px;
          box-shadow:0 6px 24px rgba(168,41,74,.15);
          font-size:.72rem; color:var(--text-dark); font-weight:600;
          transition:transform .45s cubic-bezier(.34,1.56,.64,1),opacity .35s ease;
          opacity:0; white-space:nowrap; max-width:88vw; overflow:hidden; text-overflow:ellipsis;
        }
        .song-toast.show { transform:translateX(-50%) translateY(0); opacity:1; }
        .toast-icon { font-size:1rem; animation:spinArt 4s linear infinite; }
        .toast-label { font-size:.6rem; color:var(--rose); font-weight:700; letter-spacing:.1em; text-transform:uppercase; display:block; line-height:1; margin-bottom:1px; }
      `}</style>

      {/* ── Hidden YT player ── */}
      <div style={{ position: "fixed", left: -9999, top: -9999, width: 1, height: 1, overflow: "hidden", pointerEvents: "none" }}>
        <div id="yt-player-container" />
      </div>

      {/* ── BG Petals ── */}
      <div style={{ position: "fixed", inset: 0, pointerEvents: "none", overflow: "hidden", zIndex: 0 }}>
        {Array.from({ length: 22 }, (_, i) => (
          <span key={i} className="petal-float" style={{
            left: `${(i * 4.7) % 100}vw`,
            fontSize: `${0.6 + (i % 5) * 0.22}rem`,
            animationDuration: `${10 + (i * 1.3) % 16}s`,
            animationDelay: `${(i * 0.65) % 14}s`,
          }}>{BG_GLYPHS[i % BG_GLYPHS.length]}</span>
        ))}
      </div>

      {/* ── Main stage ── */}
      <div
        style={{ position: "relative", zIndex: 10, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 16, padding: "20px 14px", width: "100%", minHeight: "100vh" }}
        onClick={startMusic}
      >
        {/* Nav row */}
        <div style={{ display: "flex", alignItems: "center", gap: 16, width: "100%", maxWidth: 1100, justifyContent: "center" }}>
          <button className="nav-btn" onClick={(e) => { e.stopPropagation(); nav(-1); }} disabled={cur === 0}>‹</button>

          {/* Book scene */}
          <div
            style={{ perspective: 2400, width: "min(900px, 90vw)", height: "min(650px, 75vh)", position: "relative", flexShrink: 0 }}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            <div className={`${flipClass}`} style={{ position: "absolute", inset: 0 }}>
              {renderPage(cur)}
            </div>
          </div>

          <button className="nav-btn" onClick={(e) => { e.stopPropagation(); nav(1); }} disabled={cur === TOTAL - 1}>›</button>
        </div>

        {/* Dots */}
        <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
          {Array.from({ length: TOTAL }, (_, i) => (
            <div key={i} className={`dot${i === cur ? " active" : ""}`} onClick={(e) => { e.stopPropagation(); go(i); }} />
          ))}
        </div>
      </div>

      {/* ── Music bar ── */}
      <div className={`music-bar${barVisible ? " visible" : ""}${barPulsing ? " pulsing" : ""}`}>
        <div className={`music-art${isPlaying ? " playing" : ""}`}>{activeSong.emoji}</div>
        <div className="music-info">
          <span className="music-label">Now Playing</span>
          <span className="music-title">{activeSong.title}</span>
          <span className="music-artist">{activeSong.artist}</span>
        </div>
        <div className={`music-eq${!isPlaying ? " paused" : ""}`}>
          <span /><span /><span /><span />
        </div>
        <button className="music-play-btn" onClick={(e) => { e.stopPropagation(); handleTogglePlay(); }}>
          {isPlaying ? "⏸" : "▶"}
        </button>
      </div>

      {/* ── Song toast ── */}
      <div className={`song-toast${toastVisible ? " show" : ""}`}>
        <span className="toast-icon">{activeSong.emoji}</span>
        <div>
          <span className="toast-label">Now Playing</span>
          <span>{activeSong.title}</span>
        </div>
      </div>
    </>
  );
}