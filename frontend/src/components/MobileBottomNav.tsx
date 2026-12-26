import {
  LayoutGrid,
  ListChecks,
  ScrollText,
  Trophy,
  Award,
} from 'lucide-react';
import type { EditionStatus, MobileTab } from '../types';

interface MobileBottomNavProps {
  activeTab: MobileTab;
  editionStatus: EditionStatus | null;
  draftMissingCount: number;
  onSelectTab: (tab: MobileTab) => void;
}

export function MobileBottomNav({
  activeTab,
  editionStatus,
  draftMissingCount,
  onSelectTab,
}: MobileBottomNavProps) {
  const isDraft = editionStatus === 'draft';
  const showDraftBadge = isDraft && draftMissingCount > 0;

  const tabs: {
    id: MobileTab;
    label: string;
    icon: typeof LayoutGrid;
    badge?: boolean;
  }[] = [
    {
      id: 'picks',
      label: isDraft ? 'Draft' : 'Picks',
      icon: isDraft ? ListChecks : LayoutGrid,
      badge: showDraftBadge,
    },
    {
      id: 'standings',
      label: 'Clasificación',
      icon: Award,
    },
    {
      id: 'rules',
      label: 'Reglas',
      icon: ScrollText,
    },
    {
      id: 'history',
      label: 'Palmarés',
      icon: Trophy,
    },
  ];

  return (
    <nav
      aria-label="Navegación principal móvil"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-white/[0.09] bg-[#0d0e14]/92 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
    >
      <div className="grid grid-cols-4">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onSelectTab(tab.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative flex min-h-[56px] flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition active:scale-95 ${
                isActive
                  ? 'text-[#f3d497]'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 h-0.5 w-8 rounded-full bg-[#e5b869] shadow-gold" />
              )}
              <span className="relative">
                <Icon
                  className={`h-5 w-5 ${
                    isActive ? 'text-[#e5b869]' : 'text-zinc-400'
                  }`}
                  strokeWidth={isActive ? 2.2 : 1.8}
                />
                {tab.badge && (
                  <span
                    aria-label="Faltan elecciones en el draft"
                    className="absolute -right-1 -top-0.5 flex h-2.5 w-2.5"
                  >
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                    <span className="relative inline-flex h-2.5 w-2.5 rounded-full border border-[#0d0e14] bg-amber-400" />
                  </span>
                )}
              </span>
              <span className="truncate leading-none">{tab.label}</span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
