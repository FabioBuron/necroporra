import {
  CheckCircle2,
  Crown,
  ListChecks,
  Scale,
  ScrollText,
  ShieldAlert,
} from 'lucide-react';
import type { EditionDetail } from '../types';
import { formatPoints } from '../lib/format';

interface RulesPanelProps {
  edition: EditionDetail;
}

export function RulesPanel({ edition }: RulesPanelProps) {
  const { rules, year } = edition;

  return (
    <section className="rounded-2xl border border-white/[0.08] bg-[#111218] shadow-editorial">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[0.07] bg-[#14161f] px-5 py-3.5 rounded-t-2xl">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5b869]/30 bg-[#e5b869]/10">
            <ScrollText className="h-4 w-4 text-[#e5b869]" />
          </div>
          <div>
            <h2 className="font-display text-lg font-semibold tracking-wide text-zinc-100">
              REGLAS · EDICIÓN {year}
            </h2>
            <p className="text-[11px] text-zinc-500">
              Reglamento oficial de puntuación, draft y restricciones
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-zinc-300">
            {rules.picksCount} picks
          </span>
          <span className="rounded-full border border-white/10 bg-white/[0.04] px-2.5 py-1 font-mono text-zinc-300">
            Mín. {rules.minNationalQuota} cupos ES
          </span>
          {rules.candidatePoolSize > 0 && (
            <span className="rounded-full border border-[#e5b869]/30 bg-[#e5b869]/10 px-2.5 py-1 font-mono text-[#f3d497]">
              Bolsa {rules.candidatePoolSize} candidatos
            </span>
          )}
        </div>
      </div>

      {/* Exact 2-column structure matching the original Google Sheet */}
      <div className="grid grid-cols-1 divide-y divide-white/[0.06] md:grid-cols-2 md:divide-x md:divide-y-0">
        {/* Column 1: Puntuación */}
        <div className="space-y-5 p-5">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-[#e5b869]">
              <Scale className="h-3.5 w-3.5" />
              Puntuación
            </h3>
            <ul className="mt-3 space-y-2.5">
              {rules.scoringGeneral.map((rule, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-300"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b869]/75" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tabla de Puntos por Edad */}
          <div className="overflow-hidden rounded-xl border border-white/[0.08] bg-[#0d0e14]">
            <div className="flex items-center justify-between border-b border-white/[0.07] bg-[#151722] px-3.5 py-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.14em] text-zinc-300">
                Baremo de puntos por edad
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] text-[#e5b869]">
                <Crown className="h-3 w-3" /> Capitán ×2
              </span>
            </div>
            <div className="divide-y divide-white/[0.05]">
              {rules.scoringBrackets.map((bracket) => {
                const maxPts = Math.max(
                  ...rules.scoringBrackets.map((b) => b.points),
                  4,
                );
                const widthPct = Math.max(12, (bracket.points / maxPts) * 100);
                return (
                  <div
                    key={bracket.label}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                  >
                    <span className="text-xs font-medium text-zinc-200">
                      {bracket.label}
                    </span>
                    <div className="flex flex-1 items-center justify-end gap-3">
                      <div className="hidden h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.06] sm:block">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#d4a04a] to-[#f3d497]"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="min-w-[4.2rem] rounded-md border border-[#e5b869]/25 bg-[#e5b869]/10 px-2 py-0.5 text-right font-mono text-xs font-semibold tabular-nums text-[#f3d497]">
                        {formatPoints(bracket.points)}{' '}
                        {bracket.points === 1 ? 'pt' : 'pts'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* Column 2: Elección y Restricciones */}
        <div className="space-y-5 p-5">
          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-cyan-300">
              <ListChecks className="h-3.5 w-3.5" />
              Elección y Draft
            </h3>
            <ol className="mt-3 space-y-2.5">
              {rules.electionRules.map((rule, idx) => {
                const isPoolRule = rule.includes('15 candidatos');
                return (
                  <li
                    key={idx}
                    className={`flex items-start gap-2.5 text-sm leading-relaxed ${
                      isPoolRule
                        ? 'rounded-xl border border-[#e5b869]/25 bg-[#e5b869]/[0.06] p-3 text-[#f3d497]/95'
                        : 'text-zinc-300'
                    }`}
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/[0.06] font-mono text-[11px] font-semibold text-cyan-300">
                      {idx + 1}
                    </span>
                    <span>{rule}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="border-t border-white/[0.06] pt-4">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.16em] text-rose-300">
              <ShieldAlert className="h-3.5 w-3.5" />
              Restricciones
            </h3>
            <ul className="mt-3 space-y-2">
              {rules.restrictions.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-300"
                >
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400/80" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
