import { useState } from 'react';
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

type RulesMobileTab = 'scoring' | 'draft';

export function RulesPanel({ edition }: RulesPanelProps) {
  const { rules, year } = edition;
  const [mobileTab, setMobileTab] = useState<RulesMobileTab>('scoring');

  return (
    <section className="space-y-3.5 md:space-y-0 md:rounded-2xl md:border md:border-white/[0.06] md:bg-[#111216]">
      {/* Mobile Minimalist Header + 2-Pill Segmented Switcher (< md) */}
      <div className="space-y-3 md:hidden">
        <div className="flex items-baseline justify-between px-0.5">
          <h2 className="font-display text-xl font-semibold tracking-tight text-zinc-50">
            Reglas <span className="font-mono text-[#e5b869]">{year}</span>
          </h2>
          <span className="font-mono text-xs text-zinc-500">
            {rules.picksCount} picks · mín. {rules.minNationalQuota} ES
          </span>
        </div>

        <div
          role="tablist"
          aria-label="Secciones del reglamento"
          className="grid grid-cols-2 gap-1 rounded-xl border border-white/[0.06] bg-[#111216] p-1"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'scoring'}
            onClick={() => setMobileTab('scoring')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mobileTab === 'scoring'
                ? 'bg-[#171920] text-[#f3d497]'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            Puntuación
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mobileTab === 'draft'}
            onClick={() => setMobileTab('draft')}
            className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium transition ${
              mobileTab === 'draft'
                ? 'bg-[#171920] text-[#f3d497]'
                : 'text-zinc-500 hover:text-zinc-200'
            }`}
          >
            Draft y Restricciones
          </button>
        </div>
      </div>

      {/* Desktop Header (md+) */}
      <div className="hidden flex-wrap items-center justify-between gap-2 rounded-t-2xl border-b border-white/[0.06] bg-[#14151b] px-5 py-3.5 md:flex">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-[#e5b869]/25 bg-[#e5b869]/[0.08]">
            <ScrollText className="h-4 w-4 text-[#e5b869]" />
          </div>
          <div>
            <h2 className="font-display text-base font-semibold tracking-wide text-zinc-100">
              REGLAS · EDICIÓN {year}
            </h2>
            <p className="text-[11px] text-zinc-500">
              Puntuación oficial, draft y restricciones
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-[11px]">
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-zinc-300">
            {rules.picksCount} picks
          </span>
          <span className="rounded-full border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 font-mono text-zinc-300">
            Mín. {rules.minNationalQuota} ES
          </span>
          {rules.candidatePoolSize > 0 && (
            <span className="rounded-full border border-[#e5b869]/25 bg-[#e5b869]/[0.08] px-2.5 py-1 font-mono text-[#f3d497]">
              Bolsa {rules.candidatePoolSize}
            </span>
          )}
        </div>
      </div>

      {/* Content Container: Single Active Tab on Mobile, 2-Column Side-by-Side on Desktop */}
      <div className="overflow-hidden rounded-2xl border border-white/[0.06] bg-[#111216] md:grid md:grid-cols-2 md:divide-x md:divide-white/[0.06] md:rounded-none md:rounded-b-2xl md:border-0 md:bg-transparent">
        {/* Column 1: Puntuación */}
        <div
          className={`space-y-5 p-4 md:p-5 ${
            mobileTab === 'scoring' ? 'block' : 'hidden md:block'
          }`}
        >
          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-[#e5b869]">
              <Scale className="h-3.5 w-3.5" />
              Puntuación
            </h3>
            <ul className="mt-3 space-y-2.5">
              {rules.scoringGeneral.map((rule, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-300"
                >
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#e5b869]/70" />
                  <span>{rule}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* Tabla de Puntos por Edad */}
          <div className="overflow-hidden rounded-xl border border-white/[0.06] bg-[#0c0d11]">
            <div className="flex items-center justify-between border-b border-white/[0.06] px-3.5 py-2.5">
              <span className="text-[11px] font-medium uppercase tracking-[0.12em] text-zinc-400">
                Puntos por edad
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] text-[#e5b869]">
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
                      <div className="hidden h-1 w-24 overflow-hidden rounded-full bg-white/[0.06] sm:block">
                        <div
                          className="h-full rounded-full bg-[#e5b869]"
                          style={{ width: `${widthPct}%` }}
                        />
                      </div>
                      <span className="min-w-[4rem] rounded-md bg-[#e5b869]/[0.1] px-2 py-0.5 text-right font-mono text-xs font-semibold tabular-nums text-[#f3d497]">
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
        <div
          className={`space-y-5 p-4 md:p-5 ${
            mobileTab === 'draft' ? 'block' : 'hidden md:block'
          }`}
        >
          <div>
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-zinc-300">
              <ListChecks className="h-3.5 w-3.5 text-[#e5b869]" />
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
                        ? 'rounded-xl border border-[#e5b869]/20 bg-[#e5b869]/[0.05] p-3 text-[#f3d497]/95'
                        : 'text-zinc-300'
                    }`}
                  >
                    <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-white/[0.05] font-mono text-[11px] font-medium text-zinc-400">
                      {idx + 1}
                    </span>
                    <span>{rule}</span>
                  </li>
                );
              })}
            </ol>
          </div>

          <div className="border-t border-white/[0.06] pt-4">
            <h3 className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.14em] text-rose-400">
              <ShieldAlert className="h-3.5 w-3.5" />
              Restricciones
            </h3>
            <ul className="mt-3 space-y-2">
              {rules.restrictions.map((item, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-2.5 text-sm leading-relaxed text-zinc-300"
                >
                  <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400/75" />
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
