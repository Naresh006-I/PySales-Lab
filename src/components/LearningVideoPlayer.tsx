import { useEffect, useState } from 'react';
import { ChevronDown, ChevronUp, Pause, Play, RotateCcw, SkipForward } from 'lucide-react';

interface VideoChapter {
  id: number;
  timestamp: string;
  durationSec: number;
  title: string;
  caption: string;
  codeLines: string[];
  activeLine: number;
  stageSummary: {
    label: string;
    before: string;
    after: string;
    bars: { label: string; pct: number }[];
  };
}

const CHAPTERS: VideoChapter[] = [
  {
    id: 0,
    timestamp: '00:00',
    durationSec: 8,
    title: '01. Combining Monthly CSV Files',
    caption:
      'Use glob and pd.concat() to merge separate monthly sales exports into a single unified Pandas DataFrame before analysis.',
    codeLines: [
      'import pandas as pd, glob',
      'files = sorted(glob.glob("Sales_*.csv"))',
      'df = pd.concat([pd.read_csv(f) for f in files], ignore_index=True)',
      'print(f"Combined shape: {df.shape}")',
    ],
    activeLine: 2,
    stageSummary: {
      label: 'Merged 6 CSV files',
      before: '6 separate monthly CSVs',
      after: '462 raw combined rows',
      bars: [
        { label: 'Jan', pct: 65 },
        { label: 'Feb', pct: 72 },
        { label: 'Mar', pct: 88 },
        { label: 'Apr', pct: 80 },
        { label: 'May', pct: 96 },
        { label: 'Jun', pct: 86 },
      ],
    },
  },
  {
    id: 1,
    timestamp: '01:15',
    durationSec: 8,
    title: '02. Cleaning NaNs & Duplicate Headers',
    caption:
      'Merged CSVs often carry blank lines and repeated column headers. Drop empty rows, filter repeated headers, and coerce numeric types.',
    codeLines: [
      'df = df.dropna(how="all")',
      'df = df[df["Order Date"].str[:2] != "Or"]',
      'df["Quantity Ordered"] = pd.to_numeric(df["Quantity Ordered"], errors="coerce")',
      'df = df.dropna(subset=["Quantity Ordered", "Price Each"])',
    ],
    activeLine: 3,
    stageSummary: {
      label: 'Data quality audit',
      before: '36 defective rows flagged',
      after: '426 verified clean orders',
      bars: [
        { label: 'Valid', pct: 92 },
        { label: 'NaN Qty', pct: 28 },
        { label: 'Empty', pct: 22 },
        { label: 'Header', pct: 15 },
      ],
    },
  },
  {
    id: 2,
    timestamp: '02:40',
    durationSec: 8,
    title: '03. Feature Engineering & NumPy Math',
    caption:
      'Extract Month and City from Order Date and Purchase Address, then compute row-level Sales = Quantity Ordered * Price Each.',
    codeLines: [
      'df["Month"] = pd.to_datetime(df["Order Date"]).dt.month',
      'df["Sales"] = df["Quantity Ordered"] * df["Price Each"]',
      'df["City"] = df["Purchase Address"].apply(lambda x: x.split(",")[1].strip())',
      'monthly_rev = df.groupby("Month")["Sales"].sum()',
    ],
    activeLine: 1,
    stageSummary: {
      label: 'Engineered columns',
      before: '6 raw string columns',
      after: 'Month, City, Sales added',
      bars: [
        { label: 'SF (CA)', pct: 94 },
        { label: 'LA (CA)', pct: 76 },
        { label: 'NYC (NY)', pct: 72 },
        { label: 'BOS (MA)', pct: 54 },
      ],
    },
  },
  {
    id: 3,
    timestamp: '04:05',
    durationSec: 8,
    title: '04. Visualizing Insights with Matplotlib',
    caption:
      'Plot monthly revenue bars, dual-axis product quantity vs price curves, and city breakdowns with formatted axis ticks.',
    codeLines: [
      'fig, ax1 = plt.subplots(figsize=(9, 4.5))',
      'ax1.bar(months, monthly_rev, color="#2563EB")',
      'ax1.set_title("Monthly Sales Revenue (USD)")',
      'plt.tight_layout(); plt.show()',
    ],
    activeLine: 1,
    stageSummary: {
      label: 'Matplotlib figures ready',
      before: 'Grouped Series',
      after: '3 publication charts',
      bars: [
        { label: 'MacBook', pct: 98 },
        { label: 'iPhone', pct: 84 },
        { label: 'ThinkPad', pct: 68 },
        { label: 'Monitor', pct: 58 },
      ],
    },
  },
];

export function LearningVideoPlayer() {
  const [isOpen, setIsOpen] = useState(true);
  const [chapterIdx, setChapterIdx] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [elapsedInChapter, setElapsedInChapter] = useState(0);

  const chapter = CHAPTERS[chapterIdx];

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      setElapsedInChapter((prev) => {
        if (prev + 0.25 >= chapter.durationSec) {
          if (chapterIdx < CHAPTERS.length - 1) {
            setChapterIdx((c) => c + 1);
            return 0;
          }
          setIsPlaying(false);
          return chapter.durationSec;
        }
        return prev + 0.25;
      });
    }, 250);
    return () => window.clearInterval(timer);
  }, [isPlaying, chapterIdx, chapter.durationSec]);

  const totalDuration = CHAPTERS.reduce((s, c) => s + c.durationSec, 0);
  const completedBefore = CHAPTERS.slice(0, chapterIdx).reduce((s, c) => s + c.durationSec, 0);
  const overallProgressPct = Math.min(100, ((completedBefore + elapsedInChapter) / totalDuration) * 100);

  // Highlight line cycles smoothly while playing
  const animatedLineIdx = isPlaying
    ? Math.floor((elapsedInChapter / chapter.durationSec) * chapter.codeLines.length) %
      chapter.codeLines.length
    : chapter.activeLine;

  const handleSelectChapter = (idx: number) => {
    setChapterIdx(idx);
    setElapsedInChapter(0);
  };

  const handleReset = () => {
    setIsPlaying(false);
    setChapterIdx(0);
    setElapsedInChapter(0);
  };

  return (
    <section
      aria-label="Optional learning video walkthrough"
      className="bg-white border border-slate-200 rounded-xl overflow-hidden"
    >
      <div className="px-5 py-4 flex items-center justify-between gap-4 border-b border-slate-100">
        <div className="min-w-0">
          <div className="flex items-center gap-2 text-xs text-slate-500">
            <span>Optional Learning Video</span>
            <span aria-hidden="true">·</span>
            <span>Interactive Walkthrough (5 min)</span>
          </div>
          <h2 className="text-base font-semibold text-slate-900 mt-0.5 truncate">
            Week 2 Guided Walkthrough: Pandas Cleaning to Matplotlib Charts
          </h2>
        </div>
        <button
          type="button"
          onClick={() => setIsOpen((v) => !v)}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          <span>{isOpen ? 'Hide Player' : 'Watch Walkthrough'}</span>
          {isOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
        </button>
      </div>

      {isOpen && (
        <div className="p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          {/* Simulated Video Canvas */}
          <div className="lg:col-span-8 flex flex-col justify-between bg-slate-900 text-slate-100 rounded-lg p-5">
            <div className="flex items-center justify-between gap-4 pb-3 border-b border-slate-800">
              <div className="text-xs font-medium text-slate-300 truncate">
                {chapter.title}
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums shrink-0">
                {chapter.timestamp} / 05:20
              </span>
            </div>

            <div className="my-4 grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
              {/* Code frame */}
              <div className="md:col-span-7 bg-slate-950 rounded-lg p-3.5 font-mono text-xs leading-relaxed overflow-x-auto border border-slate-800">
                {chapter.codeLines.map((line, idx) => {
                  const active = idx === animatedLineIdx;
                  return (
                    <div
                      key={idx}
                      className={`px-2 py-1 rounded transition-colors ${
                        active ? 'bg-blue-600/25 text-blue-200' : 'text-slate-400'
                      }`}
                    >
                      <span className="inline-block w-5 text-slate-600 select-none tabular-nums">
                        {idx + 1}
                      </span>
                      <span>{line}</span>
                    </div>
                  );
                })}
              </div>

              {/* Live visual output preview frame */}
              <div className="md:col-span-5 bg-slate-800/70 rounded-lg p-3.5 border border-slate-700/70">
                <div className="text-xs font-medium text-slate-300 mb-2">
                  {chapter.stageSummary.label}
                </div>
                <div className="space-y-1.5 mb-3">
                  {chapter.stageSummary.bars.map((bar) => (
                    <div key={bar.label} className="flex items-center gap-2 text-[11px] font-mono">
                      <span className="w-16 text-slate-400 truncate">{bar.label}</span>
                      <div className="flex-1 h-2 bg-slate-900 rounded-sm overflow-hidden">
                        <div
                          className="h-full bg-blue-500 transition-all duration-300"
                          style={{ width: `${bar.pct}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
                <div className="pt-2 border-t border-slate-700/70 text-[11px] text-slate-300 flex items-center justify-between gap-2">
                  <span className="text-slate-400 truncate">{chapter.stageSummary.before}</span>
                  <span className="text-emerald-400 font-medium shrink-0">
                    {chapter.stageSummary.after}
                  </span>
                </div>
              </div>
            </div>

            {/* Narration Caption & Playback Controls */}
            <div className="space-y-3">
              <p className="text-xs text-slate-200 bg-slate-800/80 rounded-md px-3.5 py-2.5 leading-relaxed">
                {chapter.caption}
              </p>

              {/* Progress Scrub Bar */}
              <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                <div
                  className="h-full bg-blue-500 transition-all duration-200"
                  style={{ width: `${overallProgressPct}%` }}
                />
              </div>

              <div className="flex items-center justify-between gap-4">
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPlaying((p) => !p)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-500 text-white rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {isPlaying ? (
                      <>
                        <Pause className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Play Walkthrough</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      handleSelectChapter((chapterIdx + 1) % CHAPTERS.length)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Next Chapter</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleReset}
                    aria-label="Restart walkthrough"
                    className="p-1.5 text-slate-400 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-md transition-colors cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>

                <span className="text-[11px] text-slate-400 font-mono tabular-nums">
                  Chapter {chapterIdx + 1} / {CHAPTERS.length}
                </span>
              </div>
            </div>
          </div>

          {/* Chapter Playlist */}
          <div className="lg:col-span-4 flex flex-col justify-between gap-2">
            <div>
              <h3 className="text-xs font-semibold text-slate-600 mb-2.5">
                Walkthrough Chapters
              </h3>
              <div className="space-y-2">
                {CHAPTERS.map((ch, idx) => {
                  const active = idx === chapterIdx;
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() => handleSelectChapter(idx)}
                      className={`w-full text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50/70 border-blue-200 text-slate-900'
                          : 'bg-slate-50/60 border-slate-200 text-slate-700 hover:bg-slate-100/80'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className={`text-xs font-semibold ${active ? 'text-blue-700' : 'text-slate-900'}`}>
                          {ch.title}
                        </span>
                        <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                          {ch.timestamp}
                        </span>
                      </div>
                      <p className="text-xs text-slate-600 mt-1 line-clamp-2 leading-relaxed">
                        {ch.caption}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
