import React, { useState } from 'react';
import { BookOpen } from 'lucide-react';
import type { CoverConfig } from '../types/ebook';
import { getPresetById } from '../lib/coverPresets';

interface CoverPreviewCardProps {
  config: CoverConfig;
  mode?: 'flat' | '3d' | 'tablet';
  className?: string;
  compact?: boolean;
}

export const CoverPreviewCard: React.FC<CoverPreviewCardProps> = ({
  config,
  mode = 'flat',
  className = '',
  compact = false,
}) => {
  const [imgFailed, setImgFailed] = useState(false);
  const preset = getPresetById(config.presetId);
  const isLightText =
    config.textColor.toLowerCase().startsWith('#f') ||
    config.textColor.toLowerCase().startsWith('#e');
  const scrimAlpha = Math.min(0.85, Math.max(0, config.scrimOpacity / 100));
  const scrimBg = isLightText
    ? `rgba(10, 38, 29, ${scrimAlpha})`
    : `rgba(244, 248, 246, ${scrimAlpha})`;

  const positionClass =
    config.textPosition === 'center'
      ? 'justify-center'
      : config.textPosition === 'bottom'
        ? 'justify-end'
        : 'justify-start';

  const titleFont = config.fontStyle === 'serif' ? 'font-serif' : 'font-sans';

  const checkerboardStyle: React.CSSProperties | undefined =
    config.bgMode === 'transparent'
      ? {
          backgroundImage:
            'linear-gradient(45deg, #D2E1D9 25%, transparent 25%), linear-gradient(-45deg, #D2E1D9 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #D2E1D9 75%), linear-gradient(-45deg, transparent 75%, #D2E1D9 75%)',
          backgroundSize: '18px 18px',
          backgroundPosition: '0 0, 0 9px, 9px -9px, -9px 0px',
          backgroundColor: '#ffffff',
        }
      : undefined;

  const face = (
    <div
      className={`relative aspect-[1/1.414] w-full overflow-hidden select-none ${
        mode === 'flat' ? 'border border-[#CFE0D8] rounded-md' : 'rounded-r-md rounded-l-[2px]'
      }`}
      style={
        config.bgMode === 'transparent'
          ? checkerboardStyle
          : { backgroundColor: config.bgColor }
      }
    >
      {config.bgMode === 'photo' && !imgFailed && (
        <img
          src={preset.imageUrl}
          alt={`Latar cover ${preset.name}`}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 w-full h-full object-cover"
        />
      )}

      {config.bgMode === 'photo' && imgFailed && (
        <div
          className="absolute inset-0 flex items-end justify-end p-6 opacity-20"
          style={{
            background: `linear-gradient(145deg, ${config.bgColor}, ${config.accentColor})`,
          }}
        >
          <BookOpen className="w-16 h-16" style={{ color: config.textColor }} />
        </div>
      )}

      {config.bgMode === 'solid' && (
        <div className="absolute inset-0 pointer-events-none">
          <div
            className="absolute bottom-0 left-0 right-0 h-[16%]"
            style={{ backgroundColor: config.accentColor, opacity: 0.14 }}
          />
          <div
            className="absolute bottom-0 right-[8%] w-[14%] h-[25%]"
            style={{ backgroundColor: config.accentColor, opacity: 0.24 }}
          />
        </div>
      )}

      {config.bgMode === 'photo' && scrimAlpha > 0 && (
        <div
          className="absolute inset-0 pointer-events-none"
          style={{ backgroundColor: scrimBg }}
        />
      )}

      {config.showFrame && (
        <div
          className="absolute inset-[5%] border pointer-events-none"
          style={{ borderColor: config.accentColor, borderWidth: compact ? 1 : 2 }}
        />
      )}

      <div
        className={`relative z-10 h-full flex flex-col ${positionClass} ${
          compact ? 'p-4' : 'p-7 sm:p-9'
        }`}
        style={{ color: config.textColor }}
      >
        {config.textPosition === 'bottom' && (
          <div className="mb-auto pt-1">
            <p className={`${compact ? 'text-[9px]' : 'text-xs'} font-semibold tracking-wide opacity-90`}>
              {config.authorText || 'Nama Penulis'}
            </p>
          </div>
        )}

        <div>
          <div
            className={`${compact ? 'w-6 h-1 mb-2.5' : 'w-10 h-1.5 mb-5'}`}
            style={{ backgroundColor: config.accentColor }}
          />
          <h3
            className={`${titleFont} font-bold leading-[1.12] tracking-tight ${
              compact ? 'text-sm line-clamp-3' : 'text-xl sm:text-2xl'
            }`}
            style={{ textWrap: 'balance' }}
          >
            {config.titleText || 'Judul Ebook Anda'}
          </h3>
          {config.subtitleText && (
            <p
              className={`leading-snug opacity-85 ${
                compact ? 'text-[9px] mt-1.5 line-clamp-2' : 'text-xs sm:text-[13px] mt-3 max-w-[92%]'
              }`}
            >
              {config.subtitleText}
            </p>
          )}
        </div>

        {config.textPosition !== 'bottom' && (
          <div className={`mt-auto ${compact ? 'pt-2' : 'pt-4'}`}>
            <p className={`${compact ? 'text-[9px]' : 'text-xs'} font-semibold opacity-90`}>
              {config.authorText || 'Nama Penulis'}
            </p>
            {!compact && (
              <p className="font-mono text-[9px] opacity-60 mt-1 tabular-nums">
                A4 · 2480×3508 · Edisi Digital
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );

  if (mode === '3d') {
    return (
      <div className={`book-3d-stage flex items-center justify-center py-8 px-6 ${className}`}>
        <div className="book-3d-volume w-full max-w-[290px]">
          <div className="book-3d-front">{face}</div>
          <div
            className="book-3d-spine"
            style={{ backgroundColor: config.bgMode === 'transparent' ? '#1B4739' : config.bgColor }}
          />
          <div className="book-3d-pages" />
        </div>
      </div>
    );
  }

  if (mode === 'tablet') {
    return (
      <div className={`flex items-center justify-center py-6 px-4 ${className}`}>
        <div className="w-full max-w-[300px] bg-[#0C2E23] rounded-[22px] p-3.5 shadow-xl border border-[#1E5140]">
          <div className="w-1.5 h-1.5 rounded-full bg-[#326857] mx-auto mb-2.5" />
          <div className="rounded-[10px] overflow-hidden bg-white">{face}</div>
          <div className="w-12 h-1 rounded-full bg-[#255747] mx-auto mt-3" />
        </div>
      </div>
    );
  }

  return <div className={className}>{face}</div>;
};
