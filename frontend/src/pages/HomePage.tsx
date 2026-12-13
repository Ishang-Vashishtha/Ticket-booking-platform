import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, Radio, Sparkles } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { Stage3DCanvas, StageCategory } from '../components/stage/Stage3DCanvas';

const STAGE_LIGHTING_PRESETS: ReadonlyArray<{
  category: StageCategory;
  label: string;
  accent: string;
}> = [
  { category: 'concert', label: 'Concert', accent: '#FF5A3C' },
  { category: 'conference', label: 'Conference', accent: '#8B5CF6' },
  { category: 'sports', label: 'Sports', accent: '#2EE59D' },
  { category: 'theatre', label: 'Theatre', accent: '#F5B942' },
];

export function HomePage(): React.ReactElement {
  const { isAuthenticated } = useAuth();
  const [activeCategory, setActiveCategory] = useState<StageCategory>('concert');

  return (
    <section className="stage-backdrop relative min-h-[calc(100vh-65px)] overflow-hidden">
      {/* Interactive 3D Stage Microphone Layer */}
      <Stage3DCanvas activeCategory={activeCategory} />

      {/* Left-aligned background-free hero typography (pointer-events-none) */}
      <div className="pointer-events-none relative z-10 mx-auto flex min-h-[calc(100vh-65px)] max-w-7xl flex-col justify-center px-4 py-16 sm:px-6 lg:px-8">
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55 }}
          className="max-w-xl"
        >
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.2em] text-[#FF5A3C]">
            <Radio className="h-3.5 w-3.5" />
            <span>Atomic Seat-Locked Ticketing</span>
          </div>

          <h1 className="mt-4 font-display text-4xl font-bold leading-[1.08] tracking-tight text-[#F6F4EE] sm:text-6xl">
            Front-Row Access, Zero Oversells.
          </h1>

          <p className="mt-5 text-base leading-relaxed text-[#F6F4EE]/75 sm:text-lg">
            Reserve concerts, conferences, derby finals, and live theatre with
            PostgreSQL row-locked inventory and instant digital passes.
          </p>

          <div className="pointer-events-auto mt-8 flex flex-wrap items-center gap-4">
            <Link
              to={isAuthenticated ? '/events' : '/auth'}
              className="inline-flex items-center gap-2 rounded-xl bg-[#FF5A3C] px-6 py-3.5 text-sm font-semibold text-[#0B0D14] shadow-lg shadow-[#FF5A3C]/25 transition hover:bg-[#ff7157]"
            >
              <span>{isAuthenticated ? 'Browse Upcoming Events' : 'Enter Box Office'}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>

            {isAuthenticated && (
              <Link
                to="/bookings"
                className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-[#141824]/80 px-5 py-3.5 text-sm font-medium text-[#F6F4EE] backdrop-blur-sm transition hover:border-[#F5B942]/60"
              >
                My Passes
              </Link>
            )}
          </div>

          {/* Interactive Stage Lighting Category Switches */}
          <div className="pointer-events-auto mt-10">
            <p className="mb-2.5 flex items-center gap-1.5 text-xs font-medium uppercase tracking-wider text-[#F6F4EE]/55">
              <Sparkles className="h-3.5 w-3.5 text-[#F5B942]" />
              <span>Stage Rig Lighting — Drag to orbit · Scroll to zoom · Click mic to pulse</span>
            </p>
            <div className="flex flex-wrap gap-2">
              {STAGE_LIGHTING_PRESETS.map((preset) => {
                const isSelected = activeCategory === preset.category;
                return (
                  <button
                    key={preset.category}
                    type="button"
                    onClick={() => setActiveCategory(preset.category)}
                    className={`inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-semibold transition ${
                      isSelected
                        ? 'border-white/40 bg-[#1B2131] text-[#F6F4EE]'
                        : 'border-white/10 bg-[#141824]/70 text-[#F6F4EE]/65 hover:border-white/25 hover:text-[#F6F4EE]'
                    }`}
                  >
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: preset.accent }}
                    />
                    {preset.label}
                  </button>
                );
              })}
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  );
}
