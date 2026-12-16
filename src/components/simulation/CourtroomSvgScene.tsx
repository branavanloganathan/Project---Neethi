import React from 'react';
import { CourtCode } from '../../lib/legal-rules';

export type SimSpeakerRole =
  | 'judge'
  | 'user_counsel'
  | 'opposing_counsel'
  | 'witness'
  | 'registrar'
  | 'interpreter'
  | 'jury';

interface CourtroomSvgSceneProps {
  courtType: CourtCode;
  juryMode?: boolean;
  showInterpreter?: boolean;
  activeSpeaker: SimSpeakerRole;
  activeSpeakerName: string;
  speechText: string;
  gavelActive?: boolean;
  courtLanguageLabel: string;
}

export const CourtroomSvgScene: React.FC<CourtroomSvgSceneProps> = ({
  courtType,
  juryMode = false,
  showInterpreter = true,
  activeSpeaker,
  activeSpeakerName,
  speechText,
  gavelActive = false,
  courtLanguageLabel,
}) => {
  const benchCount = courtType === 'sc' ? 3 : courtType === 'ca' ? 2 : 1;
  const isTrialCourt = courtType === 'dc' || courtType === 'mc' || courtType === 'hc';
  const hasDock = courtType === 'mc' || courtType === 'hc';
  const showJury = courtType === 'hc' && juryMode;

  const isHighlighted = (role: SimSpeakerRole) => activeSpeaker === role;

  const courtTitle =
    courtType === 'sc'
      ? 'SUPREME COURT OF SRI LANKA'
      : courtType === 'ca'
      ? 'COURT OF APPEAL OF SRI LANKA'
      : courtType === 'hc'
      ? 'HIGH COURT OF THE PROVINCE'
      : courtType === 'mc'
      ? "MAGISTRATE'S COURT"
      : 'DISTRICT COURT';

  const speakerRing = (role: SimSpeakerRole) =>
    isHighlighted(role) ? '#d97706' : '#52525b';

  return (
    <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-950 text-zinc-100 overflow-hidden shadow-sm">
      {/* Top Scene Banner */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-2 bg-zinc-900 border-b border-zinc-800 text-[11px]">
        <span className="font-mono tracking-wider text-amber-400 font-semibold">
          {courtTitle}
        </span>
        <span className="font-mono text-zinc-400">{courtLanguageLabel}</span>
      </div>

      {/* Live Speech Bubble */}
      <div className="px-4 py-3 bg-zinc-900/70 border-b border-zinc-800 min-h-[76px] flex items-start gap-3">
        <div
          className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-mono uppercase tracking-wide ${
            activeSpeaker === 'judge'
              ? 'bg-amber-600 text-white'
              : activeSpeaker === 'opposing_counsel'
              ? 'bg-red-700 text-white'
              : activeSpeaker === 'user_counsel'
              ? 'bg-emerald-700 text-white'
              : 'bg-zinc-700 text-zinc-100'
          }`}
        >
          {activeSpeakerName}
        </div>
        <p className="text-xs sm:text-sm text-zinc-100 leading-relaxed">{speechText}</p>
      </div>

      {/* Interactive Layered SVG Courtroom */}
      <div className="relative bg-gradient-to-b from-zinc-900 to-zinc-950 p-3">
        <svg
          viewBox="0 0 800 430"
          className="w-full h-auto max-h-[380px] select-none"
          role="img"
          aria-label={`${courtTitle} interactive courtroom architecture`}
        >
          {/* Architectural Wood Panel Backdrop */}
          <rect x="20" y="14" width="760" height="402" rx="12" fill="#18181b" stroke="#3f3f46" strokeWidth="1.5" />
          <line x1="20" y1="126" x2="780" y2="126" stroke="#27272a" strokeWidth="1.5" />

          {/* National Crest & Canopy over Bench */}
          <circle cx="400" cy="34" r="14" fill="#92400e" stroke="#fbbf24" strokeWidth="1.5" />
          <text x="400" y="38" textAnchor="middle" fill="#fef3c7" fontSize="9" fontWeight="700">
            SL
          </text>

          {/* Elevated Judicial Bench */}
          <rect
            x="230"
            y="54"
            width="340"
            height="64"
            rx="6"
            fill="#451a03"
            stroke={speakerRing('judge')}
            strokeWidth={isHighlighted('judge') ? '3' : '1.5'}
          />
          {Array.from({ length: benchCount }).map((_, idx) => {
            const spacing = 340 / (benchCount + 1);
            const cx = 230 + spacing * (idx + 1);
            return (
              <g key={idx}>
                <circle
                  cx={cx}
                  cy="75"
                  r="11"
                  fill={isHighlighted('judge') ? '#fbbf24' : '#e4e4e7'}
                  className={isHighlighted('judge') ? 'motion-safe:animate-pulse' : ''}
                />
                <path
                  d={`M${cx - 16} 108 C${cx - 16} 90, ${cx + 16} 90, ${cx + 16} 108 Z`}
                  fill={courtType === 'sc' || courtType === 'ca' ? '#991b1b' : '#27272a'}
                  stroke="#fbbf24"
                  strokeWidth="1"
                />
              </g>
            );
          })}
          <text x="400" y="132" textAnchor="middle" fill="#a1a1aa" fontSize="10" fontFamily="monospace">
            JUDICIAL BENCH ({benchCount} {benchCount === 1 ? 'JUDGE' : 'JUSTICES'})
          </text>

          {/* Gavel Indicator */}
          {gavelActive && (
            <g className="motion-safe:animate-bounce">
              <rect x="536" y="64" width="22" height="8" rx="2" fill="#f59e0b" />
              <line x1="547" y1="72" x2="547" y2="92" stroke="#fcd34d" strokeWidth="3" />
            </g>
          )}

          {/* Registrar / Mudaliyar Desk */}
          <rect
            x="330"
            y="144"
            width="140"
            height="40"
            rx="5"
            fill="#27272a"
            stroke={speakerRing('registrar')}
            strokeWidth={isHighlighted('registrar') ? '2.5' : '1.2'}
          />
          <circle cx="354" cy="164" r="7" fill="#d4d4d8" />
          <text x="410" y="168" textAnchor="middle" fill="#e4e4e7" fontSize="10" fontFamily="monospace">
            REGISTRAR / MUDALIYAR
          </text>

          {/* Witness Box (Trial Courts Only) */}
          {isTrialCourt && (
            <g>
              <rect
                x="62"
                y="148"
                width="126"
                height="72"
                rx="6"
                fill="#1e293b"
                stroke={speakerRing('witness')}
                strokeWidth={isHighlighted('witness') ? '3' : '1.5'}
              />
              <circle
                cx="125"
                cy="174"
                r="10"
                fill={isHighlighted('witness') ? '#fbbf24' : '#cbd5e1'}
                className={isHighlighted('witness') ? 'motion-safe:animate-pulse' : ''}
              />
              <text x="125" y="206" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                WITNESS BOX
              </text>
            </g>
          )}

          {/* Interpreter Box (When Language Translation / Art. 24 Active) */}
          {showInterpreter && (
            <g>
              <rect
                x="612"
                y="148"
                width="126"
                height="56"
                rx="6"
                fill="#1e293b"
                stroke={speakerRing('interpreter')}
                strokeWidth={isHighlighted('interpreter') ? '3' : '1.2'}
              />
              <circle cx="675" cy="168" r="8" fill="#cbd5e1" />
              <text x="675" y="194" textAnchor="middle" fill="#cbd5e1" fontSize="10" fontFamily="monospace">
                INTERPRETER
              </text>
            </g>
          )}

          {/* Jury Box (High Court Jury Trial Mode) */}
          {showJury && (
            <g>
              <rect
                x="612"
                y="214"
                width="126"
                height="76"
                rx="6"
                fill="#292524"
                stroke="#f59e0b"
                strokeWidth="1.5"
              />
              {Array.from({ length: 7 }).map((_, idx) => (
                <circle
                  key={idx}
                  cx={630 + (idx % 4) * 26}
                  cy={234 + Math.floor(idx / 4) * 24}
                  r="6"
                  fill="#d6d3d1"
                />
              ))}
              <text x="675" y="282" textAnchor="middle" fill="#fcd34d" fontSize="9" fontFamily="monospace">
                7-MEMBER JURY
              </text>
            </g>
          )}

          {/* Accused Dock (MC & HC) */}
          {hasDock && (
            <g>
              <rect x="62" y="240" width="126" height="60" rx="6" fill="#27272a" stroke="#71717a" strokeWidth="1.2" />
              <circle cx="105" cy="264" r="8" fill="#a1a1aa" />
              <circle cx="145" cy="264" r="8" fill="#52525b" />
              <text x="125" y="290" textAnchor="middle" fill="#a1a1aa" fontSize="9.5" fontFamily="monospace">
                ACCUSED DOCK & GUARD
              </text>
            </g>
          )}

          {/* Counsel Lectern (Active Counsel Stand) */}
          <rect x="372" y="206" width="56" height="36" rx="4" fill="#78350f" stroke="#d97706" strokeWidth="1.5" />
          <text x="400" y="228" textAnchor="middle" fill="#fef3c7" fontSize="9" fontFamily="monospace">
            LECTERN
          </text>

          {/* Plaintiff / State Counsel Table */}
          <g>
            <rect
              x="210"
              y="262"
              width="170"
              height="68"
              rx="6"
              fill="#064e3b"
              stroke={speakerRing('user_counsel')}
              strokeWidth={isHighlighted('user_counsel') ? '3' : '1.5'}
            />
            <circle
              cx="295"
              cy="288"
              r="10"
              fill={isHighlighted('user_counsel') ? '#34d399' : '#d1fae5'}
              className={isHighlighted('user_counsel') ? 'motion-safe:animate-pulse' : ''}
            />
            <text x="295" y="316" textAnchor="middle" fill="#ecfdf5" fontSize="10" fontFamily="monospace">
              YOUR COUNSEL TABLE
            </text>
          </g>

          {/* Opposing Counsel Table */}
          <g>
            <rect
              x="420"
              y="262"
              width="170"
              height="68"
              rx="6"
              fill="#450a0a"
              stroke={speakerRing('opposing_counsel')}
              strokeWidth={isHighlighted('opposing_counsel') ? '3' : '1.5'}
            />
            <circle
              cx="505"
              cy="288"
              r="10"
              fill={isHighlighted('opposing_counsel') ? '#f87171' : '#fee2e2'}
              className={isHighlighted('opposing_counsel') ? 'motion-safe:animate-pulse' : ''}
            />
            <text x="505" y="316" textAnchor="middle" fill="#fef2f2" fontSize="10" fontFamily="monospace">
              OPPOSING COUNSEL
            </text>
          </g>

          {/* Public Gallery Bar */}
          <rect x="90" y="358" width="620" height="40" rx="6" fill="#27272a" stroke="#3f3f46" strokeWidth="1" />
          <text x="400" y="382" textAnchor="middle" fill="#a1a1aa" fontSize="10.5" fontFamily="monospace">
            PUBLIC GALLERY & COURT STENOGRAPHER RECORD
          </text>
        </svg>
      </div>
    </div>
  );
};
