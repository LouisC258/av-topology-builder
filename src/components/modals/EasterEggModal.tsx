import React, { useEffect } from 'react';
import { Award, Code2, Heart, Sparkles, X } from 'lucide-react';
import { AppLogo } from '../icons/AppLogo';

interface EasterEggModalProps {
  open: boolean;
  onClose: () => void;
}

/**
 * Secret Easter Egg Modal — triggered by 5 consecutive clicks on "Louis Chu".
 * Uses explicit dark palette styles so the golden tribute card stays rich and dramatic
 * regardless of whether the app is in Dark Studio or Light Blueprint mode.
 */
export const EasterEggModal: React.FC<EasterEggModalProps> = ({ open, onClose }) => {
  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-[100] flex items-center justify-center p-4 backdrop-blur-md"
      style={{ backgroundColor: 'rgba(2, 6, 23, 0.82)' }}
    >
      <div
        className="relative w-full max-w-lg rounded-2xl p-6 overflow-hidden space-y-5 shadow-2xl"
        style={{
          backgroundColor: '#0f172a',
          border: '2px solid rgba(245, 158, 11, 0.55)',
          boxShadow: '0 25px 60px -12px rgba(245, 158, 11, 0.18), 0 0 0 1px rgba(56, 189, 248, 0.12)',
          color: '#f8fafc',
        }}
      >
        {/* Top Ambient Tri-Color Glow */}
        <div
          className="absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-36 blur-3xl pointer-events-none"
          style={{
            background:
              'linear-gradient(90deg, rgba(34,211,238,0.28), rgba(244,114,182,0.26), rgba(52,211,153,0.28))',
          }}
        />

        {/* Top-Right Close Icon */}
        <button
          onClick={onClose}
          className="absolute top-3.5 right-3.5 p-1.5 rounded-lg transition hover:opacity-100 opacity-70"
          style={{ color: '#94a3b8', backgroundColor: 'rgba(30, 41, 59, 0.7)' }}
          aria-label="Close tribute modal"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Header with Large Custom SVG Logo */}
        <div className="flex flex-col items-center text-center space-y-2.5 relative">
          <div className="p-1 rounded-2xl shadow-xl">
            <AppLogo size={68} glow />
          </div>

          <div>
            <div
              className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-widest"
              style={{ color: '#fbbf24' }}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Hall of Fame &amp; Special Tribute</span>
              <Sparkles className="w-3.5 h-3.5" />
            </div>
            <h3 className="text-xl font-extrabold tracking-tight mt-0.5" style={{ color: '#ffffff' }}>
              AV- Topology Builder
            </h3>
            <div
              className="inline-flex items-center gap-1.5 mt-2 px-3.5 py-1 rounded-full text-xs font-bold"
              style={{
                background: 'linear-gradient(90deg, rgba(37,99,235,0.32), rgba(6,182,212,0.32))',
                border: '1px solid rgba(34, 211, 238, 0.45)',
                color: '#67e8f9',
              }}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Developed &amp; Engineered by Louis Chu</span>
            </div>
          </div>
        </div>

        {/* Tribute Content Card (Bilingual) */}
        <div
          className="rounded-xl p-4 space-y-3.5 text-xs leading-relaxed relative"
          style={{
            backgroundColor: 'rgba(2, 6, 23, 0.88)',
            border: '1px solid rgba(51, 65, 85, 0.85)',
          }}
        >
          <div
            className="flex items-center gap-2 font-bold pb-2"
            style={{
              color: '#fcd34d',
              borderBottom: '1px solid rgba(51, 65, 85, 0.8)',
            }}
          >
            <Award className="w-4 h-4 shrink-0" style={{ color: '#fbbf24' }} />
            <span>特別鳴謝 (Special Acknowledgements — HKBU)</span>
          </div>

          {/* Two Mentors Highlight Cards */}
          <div className="grid grid-cols-2 gap-2.5">
            <div
              className="p-3 rounded-xl text-center"
              style={{
                backgroundColor: '#0f172a',
                border: '1px solid rgba(34, 211, 238, 0.25)',
              }}
            >
              <div className="text-sm font-bold" style={{ color: '#ffffff' }}>
                蔡家明先生
              </div>
              <div className="text-[11px] font-semibold mt-0.5" style={{ color: '#22d3ee' }}>
                Mr. Kenneth Choi
              </div>
              <div className="text-[10px] mt-1" style={{ color: '#94a3b8' }}>
                良師・摯友・上司
              </div>
            </div>

            <div
              className="p-3 rounded-xl text-center"
              style={{
                backgroundColor: '#0f172a',
                border: '1px solid rgba(52, 211, 153, 0.25)',
              }}
            >
              <div className="text-sm font-bold" style={{ color: '#ffffff' }}>
                鍾兆文先生
              </div>
              <div className="text-[11px] font-semibold mt-0.5" style={{ color: '#34d399' }}>
                Mr. Chung Siu Man
              </div>
              <div className="text-[10px] mt-1" style={{ color: '#94a3b8' }}>
                良師・摯友・上司
              </div>
            </div>
          </div>

          {/* Chinese Tribute */}
          <p className="text-xs leading-relaxed" style={{ color: '#e2e8f0' }}>
            謹以此系統獻給我在{' '}
            <span className="font-semibold" style={{ color: '#fcd34d' }}>
              香港浸會大學 (HKBU)
            </span>{' '}
            時期的兩位重要引路人——
            <span className="font-bold" style={{ color: '#ffffff' }}>
              蔡家明先生 (Kenneth Choi)
            </span>{' '}
            與{' '}
            <span className="font-bold" style={{ color: '#ffffff' }}>
              鍾兆文先生 (Chung Siu Man)
            </span>
            。感謝兩位昔日在工作上的悉心提攜、信任與指導；你們既是我的最佳上司，亦是我人生中難得的好友與良師。這段在浸大並肩作戰的歲月，成就了今天的我。
          </p>

          {/* English Tribute */}
          <p
            className="text-[11px] italic pt-2.5 leading-relaxed"
            style={{
              color: '#94a3b8',
              borderTop: '1px solid rgba(30, 41, 59, 0.9)',
            }}
          >
            &ldquo;A heartfelt tribute to{' '}
            <strong style={{ color: '#f1f5f9' }}>Mr. Kenneth Choi</strong> and{' '}
            <strong style={{ color: '#f1f5f9' }}>Mr. Chung Siu Man</strong> from my time at{' '}
            <strong style={{ color: '#fcd34d' }}>Hong Kong Baptist University (HKBU)</strong>. More
            than just exceptional supervisors, you have been true mentors and lifelong friends.
            Thank you for your unwavering guidance, trust, and camaraderie that shaped my
            professional journey.&rdquo;
          </p>
        </div>

        {/* Close Button */}
        <div className="flex justify-center pt-1">
          <button
            onClick={onClose}
            className="px-6 py-2.5 rounded-xl font-bold text-xs inline-flex items-center gap-1.5 transition hover:brightness-110 active:scale-95 cursor-pointer"
            style={{
              background: 'linear-gradient(90deg, #f59e0b, #fbbf24)',
              color: '#0f172a',
              boxShadow: '0 8px 24px rgba(245, 158, 11, 0.3)',
            }}
          >
            <Heart className="w-3.5 h-3.5 fill-rose-600 text-rose-600" />
            <span>銘記於心・關閉視窗</span>
          </button>
        </div>
      </div>
    </div>
  );
};
